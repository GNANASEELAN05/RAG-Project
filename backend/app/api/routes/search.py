from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db, get_vector_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.document import Document
from app.models.usage_logs import SearchLog
from app.schemas.search import SearchRequest
from app.services.search_service import hybrid_search

router = APIRouter()

@router.post("/query")
async def search_query(
    request: SearchRequest,
    db: AsyncSession = Depends(get_db),
    vector_db: AsyncSession = Depends(get_vector_db),
    current_user: User = Depends(get_current_user)
):
    if not request.query or not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    if not request.project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")

    # 1. Fetch valid document IDs for current tenant and project
    stmt = select(Document.id).where(Document.project_id == request.project_id).where(Document.status == "completed")
    if current_user.role != "SUPER_ADMIN":
        stmt = stmt.where(Document.tenant_id == current_user.tenant_id)

    result = await db.execute(stmt)
    doc_ids = [str(row) for row in result.scalars().all()]
    
    if not doc_ids:
        return {
            "success": True,
            "results": []
        }

    # 2. Perform hybrid search
    results = await hybrid_search(vector_db, doc_ids, request.query, limit=request.top_k or 5, filters=request.filters)
    
    # 3. Log search
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        from app.models.usage_logs import SuperAdminSearchLog
        search_log = SuperAdminSearchLog(
            super_admin_id=current_user.id,
            project_id=request.project_id,
            query=request.query
        )
    else:
        search_log = SearchLog(
            user_id=current_user.id,
            project_id=request.project_id,
            query=request.query
        )
    db.add(search_log)
    await db.commit()
    
    return {
        "success": True,
        "results": results
    }
