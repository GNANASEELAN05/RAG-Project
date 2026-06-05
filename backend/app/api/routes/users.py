from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from uuid import UUID

from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserResponse, UserUpdate, UserSettingsUpdate
from app.core.security import get_password_hash
from app.api.deps import get_current_user, get_current_admin_user

router = APIRouter()

@router.get("/", response_model=List[UserResponse])
async def read_users(
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        query = select(User).offset(skip).limit(limit)
    else:
        query = select(User).filter(User.tenant_id == current_user.tenant_id).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_in: UserCreate,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db)
):
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        query = select(User).filter(User.email == user_in.email)
        tenant_id = user_in.tenant_id if hasattr(user_in, 'tenant_id') else None
    else:
        query = select(User).filter(User.tenant_id == current_user.tenant_id, User.email == user_in.email)
        tenant_id = current_user.tenant_id
        
    result = await db.execute(query)
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="The user with this email already exists in the system.")
    
    user = User(
        tenant_id=tenant_id,
        email=user_in.email,
        password_hash=get_password_hash(user_in.password),
        role=user_in.role,
        is_active=user_in.is_active
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@router.get("/{user_id}", response_model=UserResponse)
async def read_user(
    user_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        query = select(User).filter(User.id == user_id)
    else:
        query = select(User).filter(User.tenant_id == current_user.tenant_id, User.id == user_id)
        
    result = await db.execute(query)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID,
    user_in: UserUpdate,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db)
):
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        query = select(User).filter(User.id == user_id)
    else:
        query = select(User).filter(User.tenant_id == current_user.tenant_id, User.id == user_id)
        
    result = await db.execute(query)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = user_in.model_dump(exclude_unset=True)
    if "password" in update_data:
        update_data["password_hash"] = get_password_hash(update_data.pop("password"))
        
    for field, value in update_data.items():
        setattr(user, field, value)
        
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@router.patch("/me/settings", response_model=UserResponse)
async def update_my_settings(
    settings_in: UserSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not hasattr(current_user, "tenant_id") or not current_user.tenant_id:
        raise HTTPException(status_code=400, detail="Super admins cannot configure custom API keys here")
        
    current_user.custom_api_key = settings_in.custom_api_key
    current_user.custom_llm_provider = settings_in.custom_llm_provider
    current_user.custom_llm_model = settings_in.custom_llm_model
    
    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db)
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
        
    if getattr(current_user, "role", None) == "SUPER_ADMIN":
        query = select(User).filter(User.id == user_id)
    else:
        query = select(User).filter(User.tenant_id == current_user.tenant_id, User.id == user_id)
        
    result = await db.execute(query)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    await db.delete(user)
    await db.commit()
    return None
