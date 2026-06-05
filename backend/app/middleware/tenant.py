from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from jose import jwt, JWTError
from app.core.config import settings
from app.schemas.token import TokenPayload

class TenantMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        auth_header = request.headers.get("Authorization")
        tenant_id = None
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
            try:
                payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
                token_data = TokenPayload(**payload)
                if token_data.tenant_id:
                    tenant_id = token_data.tenant_id
            except JWTError:
                pass
        
        request.state.tenant_id = tenant_id
        return await call_next(request)
