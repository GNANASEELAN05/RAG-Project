from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import ClassVar

class Settings(BaseSettings):
    DATABASE_URL: str
    VECTOR_DATABASE_URL: str = "postgresql+asyncpg://postgres:GnanaV%403791@localhost:5432/pgvectordb"
    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    GEMINI_API_KEY: str | None = None
    LLM_PROVIDER: str = "gemini"
    LLM_MODEL: str = "gemini-2.5-pro"
    ALGORITHM: ClassVar[str] = "HS256"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
