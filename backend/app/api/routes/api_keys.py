import secrets
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.future import select
from typing import List
from app.db.session import get_db
from app.models.api_key import APIKey
from app.models.user import User
from app.schemas.api_key import APIKeyCreate, APIKeyResponse, APIKeyCreateResponse
from app.api.deps import get_current_user

router = APIRouter()

def generate_api_key() -> str:
    # Generate a random 32-byte hex string and prefix it
    return f"mk_{secrets.token_hex(16)}"

def hash_api_key(api_key: str) -> str:
    return hashlib.sha256(api_key.encode()).hexdigest()

def get_key_prefix(api_key: str) -> str:
    # Store the full key so the user can retrieve it fully
    return api_key

@router.post("/", response_model=APIKeyCreateResponse)
async def create_api_key(
    request: APIKeyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    raw_key = generate_api_key()
    key_hash = hash_api_key(raw_key)
    key_prefix = get_key_prefix(raw_key)

    new_key = APIKey(
        name=request.name,
        key_hash=key_hash,
        key_prefix=key_prefix,
        project_id=request.project_id,
        user_id=current_user.id
    )

    db.add(new_key)
    try:
        await db.commit()
        await db.refresh(new_key)
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail="Could not create API Key")

    return APIKeyCreateResponse(
        id=new_key.id,
        name=new_key.name,
        key_prefix=new_key.key_prefix,
        project_id=new_key.project_id,
        created_at=new_key.created_at,
        key=raw_key
    )

@router.get("/", response_model=List[APIKeyResponse])
async def list_api_keys(
    project_id: str = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = select(APIKey).where(APIKey.user_id == current_user.id, APIKey.is_active == True)
    if project_id:
        query = query.where(APIKey.project_id == project_id)
        
    result = await db.execute(query)
    keys = result.scalars().all()
    return keys

@router.delete("/{key_id}")
async def delete_api_key(
    key_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = select(APIKey).where(
        APIKey.id == key_id, 
        APIKey.user_id == current_user.id
    )
    result = await db.execute(query)
    api_key = result.scalar_one_or_none()

    if not api_key:
        raise HTTPException(status_code=404, detail="API Key not found")

    api_key.is_active = False # Soft delete
    try:
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail="Could not delete API Key")

    return {"success": True, "message": "API Key deleted"}
