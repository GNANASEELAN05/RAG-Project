from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.tenant import Tenant
from app.models.super_admin import SuperAdmin

router = APIRouter()

async def get_super_admin(current_user = Depends(get_current_user)):
    if current_user.role != "SUPER_ADMIN":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return current_user

@router.get("/stats")
async def get_stats(
    super_admin = Depends(get_super_admin),
    db: AsyncSession = Depends(get_db)
):
    # Total Users
    users_query = select(func.count(User.id))
    users_result = await db.execute(users_query)
    total_users = users_result.scalar() or 0

    # Total Tenants (Subscriptions)
    tenants_query = select(func.count(Tenant.id))
    tenants_result = await db.execute(tenants_query)
    total_tenants = tenants_result.scalar() or 0

    return {
        "success": True,
        "stats": {
            "total_users": total_users,
            "total_subscriptions": total_tenants, # Treating tenants as subscriptions
            "total_projects": 0 # TODO: add projects table count if needed
        }
    }

@router.get("/users")
async def get_users(
    super_admin = Depends(get_super_admin),
    db: AsyncSession = Depends(get_db)
):
    # Fetch all users
    query = select(User).order_by(User.created_at.desc())
    result = await db.execute(query)
    users = result.scalars().all()
    
    return {
        "success": True,
        "users": [
            {
                "id": str(user.id),
                "email": user.email,
                "role": user.role,
                "tenant_id": str(user.tenant_id),
                "is_active": user.is_active,
                "created_at": user.created_at.isoformat() if user.created_at else None
            } for user in users
        ]
    }

@router.get("/tenants")
async def get_tenants(
    super_admin = Depends(get_super_admin),
    db: AsyncSession = Depends(get_db)
):
    # Fetch all tenants
    query = select(Tenant).order_by(Tenant.created_at.desc())
    result = await db.execute(query)
    tenants = result.scalars().all()
    
    return {
        "success": True,
        "tenants": [
            {
                "id": str(tenant.id),
                "name": tenant.name,
                "domain": tenant.domain,
                "created_at": tenant.created_at.isoformat() if tenant.created_at else None
            } for tenant in tenants
        ]
    }
