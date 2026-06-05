from pydantic import BaseModel
from typing import Optional, Dict, Any

class SearchRequest(BaseModel):
    query: str
    project_id: str
    top_k: Optional[int] = 5
    temperature: Optional[float] = 0.7
    filters: Optional[Dict[str, Any]] = None
