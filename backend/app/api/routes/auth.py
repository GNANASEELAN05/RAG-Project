from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from jose import jwt, JWTError
from app.db.session import get_db
from app.models.tenant import Tenant
from app.models.user import User
from app.models.super_admin import SuperAdmin
from app.schemas.tenant import TenantCreate
from app.schemas.user import UserCreate, UserResponse
from app.schemas.token import Token, TokenPayload
from app.core.security import get_password_hash, verify_password, create_access_token, create_refresh_token
from app.core.config import settings
from app.api.deps import get_current_user
from pydantic import BaseModel

router = APIRouter()

class RegisterRequest(BaseModel):
    tenant: TenantCreate
    user: UserCreate

@router.post("/register", response_model=UserResponse)
async def register(request: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if request.tenant.domain:
        result = await db.execute(select(Tenant).filter(Tenant.domain == request.tenant.domain))
        if result.scalars().first():
            raise HTTPException(status_code=400, detail="Domain already registered")
    
    tenant = Tenant(name=request.tenant.name, domain=request.tenant.domain)
    db.add(tenant)
    await db.flush()

    hashed_password = get_password_hash(request.user.password)
    user = User(
        tenant_id=tenant.id,
        email=request.user.email,
        password_hash=hashed_password,
        role="ADMIN"
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@router.post("/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    # First check if super admin matches email AND password
    result_sa = await db.execute(select(SuperAdmin).filter(SuperAdmin.email == form_data.username))
    user_sa = result_sa.scalars().first()
    
    user = None
    if user_sa and verify_password(form_data.password, user_sa.password_hash):
        user = user_sa
    else:
        # Check user if super admin wasn't a match
        result = await db.execute(select(User).filter(User.email == form_data.username))
        user_reg = result.scalars().first()
        if user_reg and verify_password(form_data.password, user_reg.password_hash):
            user = user_reg

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    tenant_id_str = str(user.tenant_id) if hasattr(user, 'tenant_id') and user.tenant_id else ""
    access_token = create_access_token(subject=user.id, tenant_id=tenant_id_str)
    refresh_token = create_refresh_token(subject=user.id, tenant_id=tenant_id_str)
    return {"access_token": access_token, "refresh_token": refresh_token, "token_type": "bearer"}

class RefreshTokenRequest(BaseModel):
    refresh_token: str

@router.post("/refresh", response_model=Token)
async def refresh(request: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(request.refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        token_data = TokenPayload(**payload)
        if token_data.sub is None or token_data.type != "refresh":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    from uuid import UUID
    result = await db.execute(select(User).filter(User.id == UUID(token_data.sub)))
    user = result.scalars().first()
    
    if not user:
        result_sa = await db.execute(select(SuperAdmin).filter(SuperAdmin.id == UUID(token_data.sub)))
        user = result_sa.scalars().first()

    if not user:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    tenant_id_str = str(user.tenant_id) if hasattr(user, 'tenant_id') and user.tenant_id else ""
    access_token = create_access_token(subject=user.id, tenant_id=tenant_id_str)
    refresh_token_new = create_refresh_token(subject=user.id, tenant_id=tenant_id_str)
    return {"access_token": access_token, "refresh_token": refresh_token_new, "token_type": "bearer"}

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user
