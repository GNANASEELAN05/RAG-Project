from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
import traceback

class ErrorHandlerMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as e:
            # Here we could log the error properly
            print(f"Unhandled error: {e}")
            traceback.print_exc()
            return JSONResponse(
                status_code=500,
                content={"success": False, "error": {"code": 500, "message": "Internal Server Error"}},
            )
