from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.db.session import get_db
from app.core.config import settings
from app.schemas.token import TokenPayload
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login")

async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise credentials_exception
        
    token = auth_header.split(" ")[1]
    
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        token_data = TokenPayload(**payload)
        if token_data.sub is None or token_data.type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    from app.models.super_admin import SuperAdmin
    result = await db.execute(select(User).filter(User.id == UUID(token_data.sub)))
    user = result.scalars().first()
    
    if not user:
        result_sa = await db.execute(select(SuperAdmin).filter(SuperAdmin.id == UUID(token_data.sub)))
        user = result_sa.scalars().first()

    if user is None:
        raise credentials_exception
        
    # Populate request context variables for LLM usage
    from app.services.llm_service import current_user_api_key, current_user_llm_provider, current_user_llm_model
    current_user_api_key.set(getattr(user, "custom_api_key", None))
    current_user_llm_provider.set(getattr(user, "custom_llm_provider", None))
    current_user_llm_model.set(getattr(user, "custom_llm_model", None))
    
    return user

async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

async def get_current_admin_user(
    current_user: User = Depends(get_current_active_user)
) -> User:
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return current_user
