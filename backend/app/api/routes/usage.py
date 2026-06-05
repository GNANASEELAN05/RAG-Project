from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.usage_logs import SearchLog, ChatLog
from app.models.api_key import APIKey
from app.models.tenant import Tenant
from app.models.document import Document

router = APIRouter()

PLAN_LIMITS = {
    "free": {
        "search_limit": 50,
        "chat_limit": 50,
        "project_limit": 1,
        "mb_limit": 5,
    },
    "pro": {
        "search_limit": 500,
        "chat_limit": 500,
        "project_limit": 3,
        "mb_limit": 50,
    },
    "max": {
        "search_limit": 10000,
        "chat_limit": 10000,
        "project_limit": 10,
        "mb_limit": 200,
    }
}

@router.get("/")
async def get_usage(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    is_super_admin = current_user.role == "SUPER_ADMIN"

    if is_super_admin:
        from app.models.usage_logs import SuperAdminSearchLog, SuperAdminChatLog
        search_query = select(func.count(SuperAdminSearchLog.id)).where(SuperAdminSearchLog.super_admin_id == current_user.id)
        chat_query = select(func.count(SuperAdminChatLog.id)).where(SuperAdminChatLog.super_admin_id == current_user.id)
    else:
        search_query = select(func.count(SearchLog.id)).where(SearchLog.user_id == current_user.id)
        chat_query = select(func.count(ChatLog.id)).where(ChatLog.user_id == current_user.id)

    # Count searches
    search_result = await db.execute(search_query)
    search_count = search_result.scalar() or 0

    # Count chats
    chat_result = await db.execute(chat_query)
    chat_count = chat_result.scalar() or 0

    # Fetch plan and document sizes
    plan_name = "free"
    total_size = 0
    if not is_super_admin and current_user.tenant_id:
        result_t = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
        tenant = result_t.scalar_one_or_none()
        if tenant:
            plan_name = tenant.plan or "free"
            
        size_query = select(func.sum(Document.file_size)).where(Document.tenant_id == current_user.tenant_id)
        size_result = await db.execute(size_query)
        total_size = size_result.scalar() or 0

    limits = PLAN_LIMITS.get(plan_name, PLAN_LIMITS["free"])

    return {
        "success": True,
        "usage": {
            "search_count": search_count,
            "search_limit": -1 if is_super_admin else limits["search_limit"],
            "chat_count": chat_count,
            "chat_limit": -1 if is_super_admin else limits["chat_limit"],
            "project_count": 1, # TODO: fetch actual projects
            "project_limit": -1 if is_super_admin else limits["project_limit"],
            "plan": "super_admin" if is_super_admin else plan_name,
            "total_document_size": total_size,
            "mb_limit": -1 if is_super_admin else limits["mb_limit"]
        }
    }

@router.post("/upgrade")
async def upgrade_plan(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not current_user.tenant_id:
        raise HTTPException(status_code=400, detail="User does not belong to a tenant")
    plan = data.get("plan")
    if plan not in ["free", "pro", "max"]:
        raise HTTPException(status_code=400, detail="Invalid plan name")
    
    result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
        
    tenant.plan = plan
    db.add(tenant)
    await db.commit()
    await db.refresh(tenant)
    return {"success": True, "plan": tenant.plan}

