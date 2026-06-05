import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Float
from sqlalchemy.dialects.postgresql import UUID
from app.db.base import Base

class RAGEvaluation(Base):
    __tablename__ = "rag_evaluations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(String, nullable=False, index=True)
    query = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    faithfulness = Column(Float, nullable=True)
    answer_relevance = Column(Float, nullable=True)
    retrieval_precision = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
