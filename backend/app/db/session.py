from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.core.config import settings

# Primary PostgreSQL Database
engine = create_async_engine(settings.DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# Vector Database (pgvectordb)
vector_engine = create_async_engine(settings.VECTOR_DATABASE_URL, echo=False)
VectorSessionLocal = async_sessionmaker(vector_engine, class_=AsyncSession, expire_on_commit=False)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session

async def get_vector_db():
    async with VectorSessionLocal() as session:
        yield session
