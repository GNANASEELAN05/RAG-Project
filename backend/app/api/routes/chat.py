from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import List, Dict, Optional, Any

from app.db.session import get_db, get_vector_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.document import Document
from app.models.usage_logs import ChatLog
from app.services.chat_service import process_chat_query

router = APIRouter()

class ChatRequest(BaseModel):
    message: str
    project_id: str
    history: Optional[List[Dict[str, str]]] = None
    top_k: Optional[int] = 5
    temperature: Optional[float] = 0.7
    system_prompt: Optional[str] = None
    filters: Optional[Dict[str, Any]] = None

@router.post("/query")
async def chat_query(
    request: ChatRequest,
    db: AsyncSession = Depends(get_db),
    vector_db: AsyncSession = Depends(get_vector_db),
    current_user: User = Depends(get_current_user)
):
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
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
            "answer": "You don't have any processed documents in this project yet. Please upload some documents first.",
            "sources": []
        }

    # 2. Process chat query through RAG pipeline
    try:
        response = await process_chat_query(
            db,
            vector_db,
            doc_ids,
            request.message,
            history=request.history,
            top_k=request.top_k or 5,
            temperature=request.temperature if request.temperature is not None else 0.7,
            system_prompt=request.system_prompt,
            filters=request.filters,
            project_id=request.project_id
        )
        
        # 3. Log chat
        if getattr(current_user, "role", None) == "SUPER_ADMIN":
            from app.models.usage_logs import SuperAdminChatLog
            chat_log = SuperAdminChatLog(
                super_admin_id=current_user.id,
                project_id=request.project_id,
                message=request.message
            )
        else:
            chat_log = ChatLog(
                user_id=current_user.id,
                project_id=request.project_id,
                message=request.message
            )
        db.add(chat_log)
        await db.commit()
        
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
