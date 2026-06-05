import io
import uuid
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.document import Document
from app.models.vector_chunk import DocumentChunk
from app.services.chunking_service import chunk_text
from app.services.embedding_service import get_embedding
from app.db.session import VectorSessionLocal

logger = logging.getLogger(__name__)

def table_to_markdown(table_data) -> str:
    if not table_data or not table_data[0]:
        return ""
    headers = table_data[0]
    markdown = "\n| " + " | ".join(str(h or '').replace('\n', ' ').strip() for h in headers) + " |\n"
    markdown += "| " + " | ".join("---" for _ in headers) + " |\n"
    for row in table_data[1:]:
        markdown += "| " + " | ".join(str(c or '').replace('\n', ' ').strip() for c in row) + " |\n"
    return markdown + "\n"

async def extract_text(file_content: bytes, file_name: str, file_type: str) -> str:
    """Extracts text from various file formats, preserving layouts and tables."""
    text = ""
    try:
        if file_type == "application/pdf" or file_name.lower().endswith(".pdf"):
            import fitz  # PyMuPDF
            doc = fitz.open(stream=file_content, filetype="pdf")
            for page_num, page in enumerate(doc):
                text += f"\n--- Page {page_num + 1} ---\n"
                
                # 1. Find tables
                tables = page.find_tables()
                table_bboxes = [t.bbox for t in tables]
                
                def intersects_table(bbox):
                    bx0, by0, bx1, by1 = bbox
                    for tx0, ty0, tx1, ty1 in table_bboxes:
                        if not (bx1 < tx0 or bx0 > tx1 or by1 < ty0 or by0 > ty1):
                            return True
                    return False
                
                # 2. Extract text blocks and filter out table contents
                blocks = page.get_text("blocks")
                blocks.sort(key=lambda b: (b[1], b[0]))
                
                elements = []
                for b in blocks:
                    if not intersects_table(b[:4]):
                        elements.append({
                            "type": "text",
                            "y": b[1],
                            "content": b[4]
                        })
                        
                for t in tables:
                    table_data = t.extract()
                    md_table = table_to_markdown(table_data)
                    if md_table:
                        elements.append({
                            "type": "table",
                            "y": t.bbox[1],
                            "content": md_table
                        })
                
                # Sort elements visually top-to-bottom
                elements.sort(key=lambda e: e["y"])
                for elem in elements:
                    text += elem["content"] + "\n"
            doc.close()
                 
        elif file_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" or file_name.lower().endswith(".docx"):
            import docx
            from docx.text.paragraph import Paragraph
            from docx.table import Table
            
            doc = docx.Document(io.BytesIO(file_content))
            
            # Iterate through elements in visual sequence
            for element in doc.element.body:
                if element.tag.endswith('p'):
                    p = Paragraph(element, doc)
                    if p.text.strip():
                        # Detect Headings
                        is_heading = False
                        if p.style and p.style.name.startswith('Heading'):
                            is_heading = True
                        if is_heading:
                            text += f"\n# {p.text.strip()}\n"
                        else:
                            text += p.text + "\n"
                elif element.tag.endswith('tbl'):
                    t = Table(element, doc)
                    table_data = []
                    for row in t.rows:
                        row_data = [cell.text.strip().replace('\n', ' ') for cell in row.cells]
                        clean_row = []
                        for cell in row_data:
                            if not clean_row or clean_row[-1] != cell:
                                clean_row.append(cell)
                            else:
                                clean_row.append("")
                        table_data.append(clean_row)
                    
                    if table_data:
                        text += "\n" + table_to_markdown(table_data) + "\n"
            
        else:
            # Assume text/plain
            text = file_content.decode('utf-8', errors='ignore')
            
    except Exception as e:
        logger.error(f"Error extracting text from {file_name}: {str(e)}")
        raise e
        
    return text

async def process_document_pipeline(db: AsyncSession, document_id: uuid.UUID, file_content: bytes, file_name: str, file_type: str):
    """
    Background task:
    1. Extract text
    2. Chunk text
    3. Save chunks to DB
    4. Update document status
    """
    try:
        # Get document
        result = await db.execute(select(Document).where(Document.id == document_id))
        document = result.scalar_one_or_none()
        
        if not document:
            logger.error(f"Document {document_id} not found.")
            return

        # Update status to processing
        document.status = "processing"
        await db.commit()

        # Extract Text
        text = await extract_text(file_content, file_name, file_type)

        # Chunking
        chunks = chunk_text(text, document_name=file_name)

        # Generate embeddings and store in pgvectordb
        async with VectorSessionLocal() as vector_db:
            try:
                import asyncio
                from datetime import datetime
                # Limit concurrency to 2 to avoid rate limits
                semaphore = asyncio.Semaphore(2)
                
                # Fetch metadata values once
                doc_type = document.file_type or file_type
                tenant_id_str = str(document.tenant_id)
                project_id_str = str(document.project_id)
                timestamp_str = document.created_at.isoformat() if document.created_at else datetime.utcnow().isoformat()
                
                async def fetch_embedding_and_create_chunk(i, chunk_text_content):
                    async with semaphore:
                        embedding = await get_embedding(chunk_text_content)
                        return DocumentChunk(
                            document_id=document_id,
                            content=chunk_text_content,
                            chunk_index=i,
                            metadata_json={
                                "source": file_name,
                                "chunk_index": i,
                                "document_type": doc_type,
                                "source_id": str(document_id),
                                "project_id": project_id_str,
                                "tenant_id": tenant_id_str,
                                "timestamp": timestamp_str
                            },
                            embedding=embedding
                        )

                tasks = [fetch_embedding_and_create_chunk(i, chunk_text_content) for i, chunk_text_content in enumerate(chunks)]
                db_chunks = await asyncio.gather(*tasks)

                vector_db.add_all(db_chunks)
                await vector_db.commit()
            except Exception as ve:
                logger.error(f"Vector DB insertion failed: {str(ve)}")
                await vector_db.rollback()
                raise ve

        document.status = "completed"
        await db.commit()
        
        logger.info(f"Successfully processed document {document_id} into {len(chunks)} chunks.")

    except Exception as e:
        import traceback
        traceback.print_exc()
        logger.error(f"Failed processing document {document_id}: {str(e)}")
        # Try to set status to failed
        try:
            result = await db.execute(select(Document).where(Document.id == document_id))
            document = result.scalar_one_or_none()
            if document:
                document.status = "failed"
                await db.commit()
        except:
            pass
