import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base

class SearchLog(Base):
    __tablename__ = "search_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    project_id = Column(String, nullable=False)
    query = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user = relationship("User", backref="search_logs")

class ChatLog(Base):
    __tablename__ = "chat_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    project_id = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user = relationship("User", backref="chat_logs")


class SuperAdminSearchLog(Base):
    __tablename__ = "super_admin_search_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    super_admin_id = Column(UUID(as_uuid=True), ForeignKey("super_admins.id"), nullable=False)
    project_id = Column(String, nullable=False)
    query = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    super_admin = relationship("SuperAdmin", backref="super_admin_search_logs")


class SuperAdminChatLog(Base):
    __tablename__ = "super_admin_chat_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    super_admin_id = Column(UUID(as_uuid=True), ForeignKey("super_admins.id"), nullable=False)
    project_id = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    super_admin = relationship("SuperAdmin", backref="super_admin_chat_logs")


class WidgetChatLog(Base):
    __tablename__ = "widget_chat_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    project_id = Column(String, nullable=False)
    session_id = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    sentiment = Column(String, nullable=False) # POSITIVE, NEUTRAL, NEGATIVE
    is_answered = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user = relationship("User", backref="widget_chat_logs")
