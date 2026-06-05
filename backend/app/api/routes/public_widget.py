from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from sqlalchemy.future import select
from pydantic import BaseModel
import hashlib
from typing import Optional, List, Dict

from app.db.session import get_db, get_vector_db
from app.models.api_key import APIKey
from app.models.document import Document
from app.services.chat_service import process_chat_query

router = APIRouter()

def hash_api_key(api_key: str) -> str:
    return hashlib.sha256(api_key.encode()).hexdigest()

class WidgetConfigResponse(BaseModel):
    success: bool
    project_id: str
    project_name: str
    settings: dict

@router.get("/config/{api_key}", response_model=WidgetConfigResponse)
async def get_widget_config(
    api_key: str,
    db: Session = Depends(get_db)
):
    key_hash = hash_api_key(api_key)
    query = select(APIKey).where(APIKey.key_hash == key_hash, APIKey.is_active == True)
    result = await db.execute(query)
    db_api_key = result.scalar_one_or_none()

    if not db_api_key:
        # Fallback for demo: allow matching by prefix
        query = select(APIKey).where(APIKey.key_prefix == api_key, APIKey.is_active == True)
        result = await db.execute(query)
        db_api_key = result.scalar_one_or_none()
        
    if not db_api_key:
        raise HTTPException(status_code=401, detail="Invalid API Key")

    return WidgetConfigResponse(
        success=True,
        project_id=db_api_key.project_id,
        project_name="Connected Project", # Ideally we fetch from Tenant/Project model
        settings={
            "title": "AI Assistant",
            "placeholder": "Ask me anything...",
            "welcome_message": "Hello! How can I help you today?",
            "primary_color": "#0F172A",
            "search_mode": "hybrid",
            "top_k": 5,
            "temperature": 0.7
        }
    )

class ChatRequest(BaseModel):
    api_key: str
    message: str
    session_id: Optional[str] = None
    history: Optional[List[Dict[str, str]]] = None
    top_k: Optional[int] = 5
    temperature: Optional[float] = 0.7

@router.post("/chat")
async def widget_chat(
    request: ChatRequest,
    db: Session = Depends(get_db),
    vector_db: Session = Depends(get_vector_db)
):
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    key_hash = hash_api_key(request.api_key)
    query = select(APIKey).where(APIKey.key_hash == key_hash, APIKey.is_active == True)
    result = await db.execute(query)
    db_api_key = result.scalar_one_or_none()

    if not db_api_key:
        # Fallback for demo: allow matching by prefix
        query = select(APIKey).where(APIKey.key_prefix == request.api_key, APIKey.is_active == True)
        result = await db.execute(query)
        db_api_key = result.scalar_one_or_none()

    if not db_api_key:
        raise HTTPException(status_code=401, detail="Invalid API Key")

    # Fetch valid document IDs for current user and project
    from app.models.user import User
    user_query = select(User).where(User.id == db_api_key.user_id)
    user_result = await db.execute(user_query)
    user = user_result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    from app.services.llm_service import current_user_api_key, current_user_llm_provider, current_user_llm_model
    current_user_api_key.set(getattr(user, "custom_api_key", None))
    current_user_llm_provider.set(getattr(user, "custom_llm_provider", None))
    current_user_llm_model.set(getattr(user, "custom_llm_model", None))

    session_id = request.session_id or "default_session"

    async def log_widget_chat(msg: str, ans: str, resolved: bool):
        try:
            from app.services.llm_service import analyze_sentiment
            from app.models.usage_logs import WidgetChatLog
            sentiment = await analyze_sentiment(msg)
            chat_log = WidgetChatLog(
                user_id=db_api_key.user_id,
                project_id=db_api_key.project_id,
                session_id=session_id,
                message=msg,
                answer=ans,
                sentiment=sentiment,
                is_answered=resolved
            )
            db.add(chat_log)
            await db.commit()
        except Exception as log_err:
            import logging
            logging.getLogger(__name__).error(f"Error logging widget chat: {log_err}", exc_info=True)

    stmt = (
        select(Document.id)
        .where(Document.tenant_id == user.tenant_id)
        .where(Document.project_id == db_api_key.project_id)
        .where(Document.status == "completed")
    )
    docs_result = await db.execute(stmt)
    doc_ids = [str(row) for row in docs_result.scalars().all()]
    
    if not doc_ids:
        message_lower = request.message.strip().lower().rstrip('?')
        if message_lower in ["hi", "hello", "hey"]:
            ans = "Hi! How can I help you?"
            resolved = True
        elif message_lower in ["how are you"]:
            ans = "I am doing good"
            resolved = True
        else:
            ans = "No data available"
            resolved = False
            
        await log_widget_chat(request.message, ans, resolved)
        return {
            "success": True,
            "answer": ans,
            "sources": []
        }

    try:
        response = await process_chat_query(
            db,
            vector_db,
            doc_ids,
            request.message,
            history=request.history,
            top_k=request.top_k or 5,
            temperature=request.temperature if request.temperature is not None else 0.7
        )
        
        ans = response.get("answer", "")
        ans_lower = ans.lower()
        resolved = True
        if "not present in the document" in ans_lower or "no data available" in ans_lower or "not found in the document" in ans_lower:
            resolved = False
            
        await log_widget_chat(request.message, ans, resolved)
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

