from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional
from uuid import UUID
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    role: Optional[str] = "USER"
    is_active: Optional[bool] = True

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: UUID
    tenant_id: Optional[UUID] = None
    created_at: datetime
    custom_api_key: Optional[str] = None
    custom_llm_provider: Optional[str] = None
    custom_llm_model: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None
    custom_api_key: Optional[str] = None
    custom_llm_provider: Optional[str] = None
    custom_llm_model: Optional[str] = None

class UserSettingsUpdate(BaseModel):
    custom_api_key: Optional[str] = None
    custom_llm_provider: Optional[str] = None
    custom_llm_model: Optional[str] = None
