from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Date
from typing import List, Dict, Any
from datetime import datetime, timedelta, timezone

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.usage_logs import WidgetChatLog
from app.models.api_key import APIKey
from app.models.document import Document
from app.services.llm_service import detect_faqs

router = APIRouter()

@router.get("/dashboard/{project_id}")
async def get_dashboard_analytics(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # 1. Security Check
    if current_user.role != "SUPER_ADMIN":
        # Check if project has an APIKey owned by this user
        stmt_key = select(APIKey).where(APIKey.project_id == project_id).where(APIKey.user_id == current_user.id)
        result_key = await db.execute(stmt_key)
        key = result_key.scalars().first()
        
        if not key:
            # Check if project has a document owned by this tenant
            stmt_doc = select(Document).where(Document.project_id == project_id).where(Document.tenant_id == current_user.tenant_id)
            result_doc = await db.execute(stmt_doc)
            if not result_doc.scalars().first():
                raise HTTPException(status_code=403, detail="Access denied to this project's analytics")

    # 2. Fetch general stats
    # Total Queries
    total_queries_stmt = select(func.count(WidgetChatLog.id)).where(WidgetChatLog.project_id == project_id)
    total_queries_res = await db.execute(total_queries_stmt)
    total_queries = total_queries_res.scalar() or 0

    # Total Sessions (Unique session IDs)
    total_sessions_stmt = select(func.count(func.distinct(WidgetChatLog.session_id))).where(WidgetChatLog.project_id == project_id)
    total_sessions_res = await db.execute(total_sessions_stmt)
    total_sessions = total_sessions_res.scalar() or 0

    # Average queries per session
    avg_queries_per_session = round(total_queries / total_sessions, 1) if total_sessions > 0 else 0.0

    # 3. Unanswered Queries Count & List
    unanswered_count_stmt = select(func.count(WidgetChatLog.id)).where(
        WidgetChatLog.project_id == project_id,
        WidgetChatLog.is_answered == False
    )
    unanswered_count_res = await db.execute(unanswered_count_stmt)
    unanswered_count = unanswered_count_res.scalar() or 0

    unanswered_list_stmt = select(
        WidgetChatLog.id,
        WidgetChatLog.session_id,
        WidgetChatLog.message,
        WidgetChatLog.answer,
        WidgetChatLog.created_at
    ).where(
        WidgetChatLog.project_id == project_id,
        WidgetChatLog.is_answered == False
    ).order_by(WidgetChatLog.created_at.desc()).limit(30)
    
    unanswered_list_res = await db.execute(unanswered_list_stmt)
    unanswered_queries = [
        {
            "id": str(row.id),
            "session_id": row.session_id,
            "message": row.message,
            "answer": row.answer,
            "created_at": row.created_at.isoformat() if row.created_at else None
        }
        for row in unanswered_list_res.all()
    ]

    # 4. Sentiment analysis breakdown
    sentiment_stmt = select(
        WidgetChatLog.sentiment,
        func.count(WidgetChatLog.id)
    ).where(WidgetChatLog.project_id == project_id).group_by(WidgetChatLog.sentiment)
    
    sentiment_res = await db.execute(sentiment_stmt)
    sentiment_data = {"POSITIVE": 0, "NEUTRAL": 0, "NEGATIVE": 0}
    for row in sentiment_res.all():
        sent_upper = str(row[0]).upper()
        if sent_upper in sentiment_data:
            sentiment_data[sent_upper] = row[1]
        else:
            sentiment_data["NEUTRAL"] = sentiment_data.get("NEUTRAL", 0) + row[1]

    # 5. Trends (Daily chats count for the last 14 days)
    # Get last 14 days dates to populate empty trend days
    now = datetime.now(timezone.utc)
    dates_list = [(now - timedelta(days=i)).date() for i in range(13, -1, -1)]
    trend_dict = {d.isoformat(): {"date": d.isoformat(), "chats": 0, "sessions": 0} for d in dates_list}

    # Query trend data from DB
    trend_stmt = select(
        cast(WidgetChatLog.created_at, Date),
        func.count(WidgetChatLog.id),
        func.count(func.distinct(WidgetChatLog.session_id))
    ).where(
        WidgetChatLog.project_id == project_id,
        WidgetChatLog.created_at >= (now - timedelta(days=14))
    ).group_by(cast(WidgetChatLog.created_at, Date)).order_by(cast(WidgetChatLog.created_at, Date))
    
    trend_res = await db.execute(trend_stmt)
    for row in trend_res.all():
        date_str = row[0].isoformat()
        if date_str in trend_dict:
            trend_dict[date_str]["chats"] = row[1]
            trend_dict[date_str]["sessions"] = row[2]

    trends = list(trend_dict.values())

    # 6. FAQ Grouping (cluster widget user messages via Gemini)
    # Fetch user queries (limit to last 200 messages for speed and API safety)
    queries_stmt = select(WidgetChatLog.message).where(
        WidgetChatLog.project_id == project_id
    ).order_by(WidgetChatLog.created_at.desc()).limit(200)
    
    queries_res = await db.execute(queries_stmt)
    queries_list = [row[0] for row in queries_res.all()]
    
    faqs = await detect_faqs(queries_list)

    return {
        "success": True,
        "data": {
            "summary": {
                "total_queries": total_queries,
                "total_sessions": total_sessions,
                "avg_queries_per_session": avg_queries_per_session,
                "unanswered_count": unanswered_count
            },
            "sentiment": sentiment_data,
            "trends": trends,
            "faqs": faqs,
            "unanswered_queries": unanswered_queries
        }
    }
