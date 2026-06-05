import sys
import asyncio

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy import text
from fastapi.middleware.cors import CORSMiddleware
import logging

from app.api.main import api_router
from app.middleware.error_handler import ErrorHandlerMiddleware
from app.middleware.tenant import TenantMiddleware
from app.models.vector_chunk import VectorBase
from app.db.session import engine, vector_engine, AsyncSessionLocal
from app.db.base import Base
from sqlalchemy import select
from app.models.super_admin import SuperAdmin
from app.core.security import get_password_hash

logger = logging.getLogger(__name__)

app = FastAPI(title="Module 1: Auth & Multi-Tenant System")

@app.on_event("startup")
async def startup_event():
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS db_url VARCHAR NULL;"))
            await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS db_username VARCHAR NULL;"))
            await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS db_password VARCHAR NULL;"))
            await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS db_hash VARCHAR NULL;"))
            await conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS db_specific_table VARCHAR NULL;"))
            await conn.execute(text("ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan VARCHAR NOT NULL DEFAULT 'free';"))

            
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(SuperAdmin).filter(SuperAdmin.email == "Super_Admin_gnanaseelan5555@gmail.com"))
            sa = result.scalars().first()
            if not sa:
                hashed_password = get_password_hash("Super_Admin_GnanaseelanV@3791")
                sa = SuperAdmin(
                    email="Super_Admin_gnanaseelan5555@gmail.com",
                    password_hash=hashed_password,
                    role="SUPER_ADMIN"
                )
                db.add(sa)
                await db.commit()
                logger.info("Seeded super admin user.")
                
        async with vector_engine.begin() as conn:
            await conn.run_sync(lambda sync_conn: sync_conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;")))
            await conn.run_sync(VectorBase.metadata.create_all)
        logger.info("Initialized pgvectordb tables.")
    except Exception as e:
        logger.warning(f"Could not initialize pgvectordb tables (vector extension might be missing) or db: {e}")

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "error": {"code": exc.status_code, "message": exc.detail}},
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"success": False, "error": {"code": 422, "message": str(exc.errors())}},
    )

app.add_middleware(ErrorHandlerMiddleware)
app.add_middleware(TenantMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "ok"}

app.include_router(api_router, prefix="/api/v1")
