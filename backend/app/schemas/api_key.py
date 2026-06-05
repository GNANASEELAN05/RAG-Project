from pydantic import BaseModel, UUID4
from datetime import datetime
from typing import Optional

class APIKeyCreate(BaseModel):
    name: str
    project_id: str

class APIKeyResponse(BaseModel):
    id: UUID4
    name: str
    key_prefix: str
    project_id: str
    created_at: datetime

    class Config:
        from_attributes = True

class APIKeyCreateResponse(APIKeyResponse):
    key: str # The raw key, only returned once during creation
