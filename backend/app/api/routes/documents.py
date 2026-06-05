import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import os
import requests
from bs4 import BeautifulSoup
from urllib.parse import urlparse, urljoin

from app.db.session import get_db, get_vector_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.document import Document
from app.models.vector_chunk import DocumentChunk
from app.services.ingestion_service import process_document_pipeline
from app.services.database_extractor import extract_database_to_text, test_database_connection
import re

async def check_upload_limit(db: AsyncSession, tenant_id: uuid.UUID, additional_size: int):
    # Fetch tenant's plan
    from app.models.tenant import Tenant
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = result.scalar_one_or_none()
    plan = tenant.plan if tenant else "free"
    
    # Get limit (in MB)
    mb_limit = 5
    if plan == "pro":
        mb_limit = 50
    elif plan == "max":
        mb_limit = 200
        
    limit_bytes = mb_limit * 1024 * 1024
    
    # Sum existing documents size
    size_query = select(func.sum(Document.file_size)).where(Document.tenant_id == tenant_id)
    size_result = await db.execute(size_query)
    current_size = size_result.scalar() or 0
    
    if current_size + additional_size > limit_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Upload limit exceeded. You are using {(current_size / (1024*1024)):.2f} MB of your {mb_limit} MB limit. Please upgrade your Pro or Max plan to upload more."
        )

router = APIRouter()


UPLOAD_DIR = os.path.join(os.getcwd(), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_MIME_TYPES = [
    "application/pdf",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB

@router.post("/upload")
async def upload_documents(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    project_id: str = Form(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if not sa_tenant:
            sa_tenant = Tenant(name="Super Admin Tenant", domain="superadmin.local")
            db.add(sa_tenant)
            await db.commit()
            await db.refresh(sa_tenant)
        tenant_id = sa_tenant.id
    # 1. Read files, validate types & sizes, and sum up sizes
    total_incoming_size = 0
    file_payloads = []
    
    for file in files:
        if file.content_type not in ALLOWED_MIME_TYPES and not file.filename.lower().endswith(('.pdf', '.txt', '.docx', '.md')):
            raise HTTPException(status_code=400, detail=f"Unsupported file type for {file.filename}. Only PDF, TXT, DOCX, and MD are allowed.")
        
        file_content = await file.read()
        file_size = len(file_content)
        
        if file_size > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail=f"File {file.filename} is too big. Maximum allowed size is 50MB.")
            
        total_incoming_size += file_size
        file_payloads.append((file, file_content, file_size))

    # 2. Check cumulative tenant upload limit
    await check_upload_limit(db, tenant_id, total_incoming_size)
    
    # 3. Process uploads
    document_ids = []
    for file, file_content, file_size in file_payloads:
        # Save file physically
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        with open(file_path, "wb") as f:
            f.write(file_content)
    
        # Create document record
        document = Document(
            tenant_id=tenant_id,
            project_id=project_id,
            file_name=file.filename,
            file_type=file.content_type or "application/octet-stream",
            file_size=file_size,
            status="pending"
        )
        
        db.add(document)
        await db.commit()
        await db.refresh(document)
    
        # Launch background task
        background_tasks.add_task(
            process_document_background,
            document.id,
            file_content,
            file.filename,
            file.content_type,
            current_user.custom_api_key,
            current_user.custom_llm_provider
        )
        document_ids.append(str(document.id))

    return {
        "success": True,
        "document_ids": document_ids,
        "status": "pending"
    }


@router.post("/paste")
async def paste_text(
    data: dict,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if not sa_tenant:
            sa_tenant = Tenant(name="Super Admin Tenant", domain="superadmin.local")
            db.add(sa_tenant)
            await db.commit()
            await db.refresh(sa_tenant)
        tenant_id = sa_tenant.id
    content = data.get("content", "")
    project_id = data.get("project_id")
    
    if not content or not content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty.")
    if not project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")
        
    file_content = content.encode("utf-8")
    file_size = len(file_content)
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="file is too big it has more mb than alloted")
        
    await check_upload_limit(db, tenant_id, file_size)
    
    unique_filename = f"{uuid.uuid4()}.txt"

    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    with open(file_path, "wb") as f:
        f.write(file_content)
        
    document = Document(
        tenant_id=tenant_id,
        project_id=project_id,
        file_name="Pasted Text.txt",
        file_type="text/plain",
        file_size=file_size,
        status="pending"
    )
    
    db.add(document)
    await db.commit()
    await db.refresh(document)
    
    background_tasks.add_task(
        process_document_background,
        document.id,
        file_content,
        "Pasted Text.txt",
        "text/plain",
        current_user.custom_api_key,
        current_user.custom_llm_provider
    )
    
    return {
        "success": True,
        "document_id": str(document.id),
        "status": "pending"
    }

@router.post("/url")
async def upload_url(
    data: dict,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if not sa_tenant:
            sa_tenant = Tenant(name="Super Admin Tenant", domain="superadmin.local")
            db.add(sa_tenant)
            await db.commit()
            await db.refresh(sa_tenant)
        tenant_id = sa_tenant.id

    url = data.get("url", "")
    project_id = data.get("project_id")
    url_type = data.get("url_type")
    
    if not url or not url.strip():
        raise HTTPException(status_code=400, detail="URL cannot be empty.")
    if not project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")
    if url_type not in ["website", "document"]:
        raise HTTPException(status_code=400, detail="url_type must be 'website' or 'document'.")

    await check_upload_limit(db, tenant_id, 0)


    try:
        if url_type != "website":
            response = requests.get(url, timeout=10)
            response.raise_for_status()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch URL: {str(e)}")

    if url_type == "website":
        try:
            head = requests.head(url, timeout=5, allow_redirects=True)
            head.raise_for_status()
        except:
            try:
                r = requests.get(url, timeout=5, stream=True)
                r.raise_for_status()
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Failed to reach website: {str(e)}")

        title = urlparse(url).netloc
        file_name = f"{title.strip()[:50]}.txt"
        file_type = "text/plain"
        
        document = Document(
            tenant_id=tenant_id,
            project_id=project_id,
            file_name=file_name,
            file_type=file_type,
            file_size=0,
            status="pending"
        )
        
        db.add(document)
        await db.commit()
        await db.refresh(document)
        
        background_tasks.add_task(
            crawl_website_background,
            document.id,
            url,
            file_name,
            current_user.custom_api_key,
            current_user.custom_llm_provider
        )
        
        return {
            "success": True,
            "document_id": str(document.id),
            "status": "pending"
        }

    file_content = response.content
    file_size = len(file_content)
    
    content_disposition = response.headers.get("content-disposition")
    if content_disposition and "filename=" in content_disposition:
        file_name = content_disposition.split("filename=")[1].strip('"')
    else:
        file_name = os.path.basename(urlparse(url).path)
        
    if not file_name:
        file_name = "downloaded_document"
        
    file_type = response.headers.get("content-type", "application/octet-stream")
    
    if '.' not in file_name:
        if 'pdf' in file_type:
            file_name += '.pdf'
        elif 'text' in file_type:
            file_name += '.txt'
        elif 'wordprocessingml' in file_type:
            file_name += '.docx'

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="Downloaded file is too big")

    await check_upload_limit(db, tenant_id, file_size)

    unique_filename = f"{uuid.uuid4()}_{file_name}"

    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    with open(file_path, "wb") as f:
        f.write(file_content)

    document = Document(
        tenant_id=tenant_id,
        project_id=project_id,
        file_name=file_name,
        file_type=file_type,
        file_size=file_size,
        status="pending"
    )
    
    db.add(document)
    await db.commit()
    await db.refresh(document)
    
    background_tasks.add_task(
        process_document_background,
        document.id,
        file_content,
        file_name,
        file_type,
        current_user.custom_api_key,
        current_user.custom_llm_provider
    )
    
    return {
        "success": True,
        "document_id": str(document.id),
        "status": "pending"
    }

def _scrape_website_sync(start_url: str, file_name: str, document_id: uuid.UUID):
    import logging
    from playwright.sync_api import sync_playwright
    logger = logging.getLogger(__name__)
    
    MAX_PAGES = 20
    visited = set()
    queue = [start_url]
    base_netloc = urlparse(start_url).netloc
    
    aggregated_text = []
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            while queue and len(visited) < MAX_PAGES:
                current_url = queue.pop(0)
                
                if current_url in visited:
                    continue
                    
                visited.add(current_url)
                
                page = browser.new_page()
                try:
                    page.goto(current_url, timeout=30000)
                    page.wait_for_timeout(10000)
                    
                    logger.info(f"Successfully scraped: {current_url}")
                    print(f"Crawler scraped: {current_url}")
                        
                    html_content = page.content()
                    soup = BeautifulSoup(html_content, 'html.parser')
                    
                    for script in soup(["script", "style", "header", "footer", "nav"]):
                        script.extract()
                        
                    text = soup.get_text(separator=' ', strip=True)
                    if text:
                        aggregated_text.append(f"--- URL: {current_url} ---\n{text}\n\n")
                        
                    for link in soup.find_all('a', href=True):
                        next_url = urljoin(current_url, link['href'])
                        next_parsed = urlparse(next_url)
                        
                        next_url_clean = next_parsed.scheme + "://" + next_parsed.netloc + next_parsed.path
                        
                        if next_parsed.netloc == base_netloc and next_url_clean not in visited and next_parsed.scheme in ['http', 'https']:
                            if next_url_clean not in queue:
                                queue.append(next_url_clean)
                                
                except Exception as e:
                    logger.warning(f"Failed to crawl {current_url}: {e}")
                finally:
                    page.close()
        finally:
            browser.close()

    if not aggregated_text:
        aggregated_text.append("No text could be extracted from this website.")

    final_text = "".join(aggregated_text)
    file_content = final_text.encode("utf-8")
    file_size = len(file_content)
    
    unique_filename = f"{uuid.uuid4()}_{file_name}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    with open(file_path, "wb") as f:
        f.write(file_content)
        
    return file_content, file_size

async def crawl_website_background(
    document_id: uuid.UUID,
    start_url: str,
    file_name: str,
    custom_api_key: Optional[str] = None,
    custom_llm_provider: Optional[str] = None
):
    import asyncio
    from app.db.session import AsyncSessionLocal
    from sqlalchemy import update
    
    file_content, file_size = await asyncio.to_thread(_scrape_website_sync, start_url, file_name, document_id)
    
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                await check_upload_limit(db, doc.tenant_id, file_size)
        except HTTPException as e:
            await db.execute(
                update(Document)
                .where(Document.id == document_id)
                .values(status="failed", file_size=file_size)
            )
            await db.commit()
            return

        await db.execute(
            update(Document)
            .where(Document.id == document_id)
            .values(file_size=file_size)
        )
        await db.commit()
    
    await process_document_background(document_id, file_content, file_name, "text/plain", custom_api_key, custom_llm_provider)


async def process_document_background(
    document_id: uuid.UUID,
    file_content: bytes,
    file_name: str,
    file_type: str,
    custom_api_key: Optional[str] = None,
    custom_llm_provider: Optional[str] = None
):
    from app.services.llm_service import current_user_api_key, current_user_llm_provider
    if custom_api_key:
        current_user_api_key.set(custom_api_key)
    if custom_llm_provider:
        current_user_llm_provider.set(custom_llm_provider)

    from app.db.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        await process_document_pipeline(db, document_id, file_content, file_name, file_type)

async def extract_database_background(
    document_id: uuid.UUID,
    db_url: str,
    username: str,
    password: str,
    file_name: str,
    specific_table: Optional[str] = None,
    custom_api_key: Optional[str] = None,
    custom_llm_provider: Optional[str] = None
):
    import asyncio
    from app.db.session import AsyncSessionLocal
    from sqlalchemy import update
    
    # Give some load time as requested to ensure database compute is fully awake and ready
    await asyncio.sleep(20)
    
    try:
        extracted_text = await asyncio.to_thread(extract_database_to_text, db_url, username, password, specific_table)
    except Exception as e:
        extracted_text = f"Failed to extract database: {str(e)}"
        
    file_content = extracted_text.encode("utf-8")
    file_size = len(file_content)
    
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                await check_upload_limit(db, doc.tenant_id, file_size)
        except HTTPException as e:
            await db.execute(
                update(Document)
                .where(Document.id == document_id)
                .values(status="failed", file_size=file_size)
            )
            await db.commit()
            return

        # Compute SHA-256 hash of the extracted text
        import hashlib
        text_hash = hashlib.sha256(extracted_text.encode("utf-8")).hexdigest()

        unique_filename = f"{uuid.uuid4()}_{file_name}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        with open(file_path, "wb") as f:
            f.write(file_content)
            
        await db.execute(
            update(Document)
            .where(Document.id == document_id)
            .values(file_size=file_size, db_hash=text_hash)
        )
        await db.commit()
    
    await process_document_background(document_id, file_content, file_name, "text/plain", custom_api_key, custom_llm_provider)


@router.post("/database")
async def upload_database(
    data: dict,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if not sa_tenant:
            sa_tenant = Tenant(name="Super Admin Tenant", domain="superadmin.local")
            db.add(sa_tenant)
            await db.commit()
            await db.refresh(sa_tenant)
        tenant_id = sa_tenant.id

    db_url = data.get("db_url", "")
    username = data.get("username", "")
    password = data.get("password", "")
    specific_table = data.get("specific_table")
    if specific_table and not specific_table.strip():
        specific_table = None
    project_id = data.get("project_id")
    
    if not db_url.strip():
        raise HTTPException(status_code=400, detail="Database URL cannot be empty.")
    if not username.strip():
        raise HTTPException(status_code=400, detail="Database username cannot be empty.")
    if not password.strip():
        raise HTTPException(status_code=400, detail="Database password cannot be empty.")
    if not project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")

    await check_upload_limit(db, tenant_id, 0)


    # Validate database connection before proceeding
    try:
        import asyncio
        await asyncio.to_thread(test_database_connection, db_url, username, password)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Database connection failed. Please check your credentials: {str(e)}")

    # Mask the URL for the filename and sanitize
    parsed_url = urlparse(db_url)
    db_name = parsed_url.path.strip("/") or "database"
    db_name_sanitized = re.sub(r'[^a-zA-Z0-9_]', '_', db_name)
    if specific_table:
        file_name = f"db_export_{db_name_sanitized}_{specific_table}.txt"
    else:
        file_name = f"db_export_{db_name_sanitized}.txt"
    
    document = Document(
        tenant_id=tenant_id,
        project_id=project_id,
        file_name=file_name,
        file_type="text/plain",
        file_size=0,
        status="pending",
        db_url=db_url,
        db_username=username,
        db_password=password,
        db_specific_table=specific_table
    )
    
    db.add(document)
    await db.commit()
    await db.refresh(document)
    
    background_tasks.add_task(
        extract_database_background,
        document.id,
        db_url,
        username,
        password,
        file_name,
        specific_table,
        current_user.custom_api_key,
        current_user.custom_llm_provider
    )
    
    return {
        "success": True,
        "document_id": str(document.id),
        "status": "pending"
    }

@router.get("/stats/{project_id}")
async def get_project_stats(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    vector_db: AsyncSession = Depends(get_vector_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if sa_tenant:
            tenant_id = sa_tenant.id

    # 1. Count completed documents
    doc_stmt = select(func.count(Document.id)).where(
        Document.project_id == project_id,
        Document.status == "completed"
    )
    if getattr(current_user, "role", None) != "SUPER_ADMIN" and tenant_id:
        doc_stmt = doc_stmt.where(Document.tenant_id == tenant_id)
        
    doc_res = await db.execute(doc_stmt)
    doc_count = doc_res.scalar() or 0

    # 2. Count vector chunks
    doc_ids_stmt = select(Document.id).where(
        Document.project_id == project_id,
        Document.status == "completed"
    )
    if getattr(current_user, "role", None) != "SUPER_ADMIN" and tenant_id:
        doc_ids_stmt = doc_ids_stmt.where(Document.tenant_id == tenant_id)
        
    doc_ids_res = await db.execute(doc_ids_stmt)
    doc_ids = doc_ids_res.scalars().all()
    
    vector_count = 0
    if doc_ids:
        vector_stmt = select(func.count(DocumentChunk.id)).where(DocumentChunk.document_id.in_(doc_ids))
        vector_res = await vector_db.execute(vector_stmt)
        vector_count = vector_res.scalar() or 0

    return {
        "success": True,
        "doc_count": doc_count,
        "vector_count": vector_count
    }

@router.get("")
async def list_documents(
    project_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant_id = getattr(current_user, "tenant_id", None)
    
    if not tenant_id and getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.tenant import Tenant
        result = await db.execute(select(Tenant).filter(Tenant.name == "Super Admin Tenant"))
        sa_tenant = result.scalars().first()
        if not sa_tenant:
            sa_tenant = Tenant(name="Super Admin Tenant", domain="superadmin.local")
            db.add(sa_tenant)
            await db.commit()
            await db.refresh(sa_tenant)
        tenant_id = sa_tenant.id

    query = select(Document).where(Document.tenant_id == tenant_id)
        
    if project_id:
        query = query.where(Document.project_id == project_id)
        
    result = await db.execute(query)
    docs = result.scalars().all()
    
    return {
        "success": True,
        "documents": [
            {
                "id": str(doc.id),
                "file_name": doc.file_name,
                "file_type": doc.file_type,
                "file_size": doc.file_size,
                "status": doc.status,
                "created_at": doc.created_at.isoformat() if doc.created_at else None
            }
            for doc in docs
        ]
    }


@router.get("/{document_id}")
async def get_document_status(
    document_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = select(Document).where(Document.id == document_id)
    if getattr(current_user, "role", None) != "SUPER_ADMIN":
        query = query.where(Document.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    return {
        "id": doc.id,
        "file_name": doc.file_name,
        "status": doc.status,
        "created_at": doc.created_at
    }

@router.delete("/{document_id}")
async def delete_document(
    document_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    vector_db: AsyncSession = Depends(get_vector_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Verify document exists and belongs to current tenant
    query = select(Document).where(Document.id == document_id)
    if getattr(current_user, "role", None) != "SUPER_ADMIN":
        query = query.where(Document.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    doc = result.scalar_one_or_none()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        # 2. Delete document chunks from vector database
        # Need to cast UUID to string for the vector DB if document_id is stored as string/UUID
        # The DocumentChunk schema uses UUID(as_uuid=True) for document_id
        from sqlalchemy import delete
        await vector_db.execute(
            delete(DocumentChunk).where(DocumentChunk.document_id == document_id)
        )
        await vector_db.commit()

        # 3. Delete document from main database
        await db.execute(
            delete(Document).where(Document.id == document_id)
        )
        await db.commit()

        return {
            "success": True,
            "message": "Document deleted successfully"
        }
    except Exception as e:
        await vector_db.rollback()
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")

