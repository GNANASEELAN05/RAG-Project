from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, Date, cast
import sqlalchemy as sa
from typing import List, Dict, Any
from datetime import datetime, timedelta, timezone

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.evaluation import RAGEvaluation

router = APIRouter()

@router.get("/metrics")
async def get_evaluation_metrics(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")

    # 1. Fetch overall average scores
    stmt = select(
        func.avg(RAGEvaluation.faithfulness).label("avg_faithfulness"),
        func.avg(RAGEvaluation.answer_relevance).label("avg_answer_relevance"),
        func.avg(RAGEvaluation.retrieval_precision).label("avg_retrieval_precision"),
        func.count(RAGEvaluation.id).label("total_count")
    ).where(RAGEvaluation.project_id == project_id)
    
    res = await db.execute(stmt)
    row = res.first()
    
    avg_f = float(row.avg_faithfulness) if row and row.avg_faithfulness is not None else 0.0
    avg_r = float(row.avg_answer_relevance) if row and row.avg_answer_relevance is not None else 0.0
    avg_p = float(row.avg_retrieval_precision) if row and row.avg_retrieval_precision is not None else 0.0
    total = int(row.total_count) if row and row.total_count is not None else 0

    # 2. Fetch daily average trends for last 14 days
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=13)
    
    trend_stmt = select(
        cast(RAGEvaluation.created_at, Date).label("eval_date"),
        func.avg(RAGEvaluation.faithfulness).label("avg_f"),
        func.avg(RAGEvaluation.answer_relevance).label("avg_r"),
        func.avg(RAGEvaluation.retrieval_precision).label("avg_p")
    ).where(
        RAGEvaluation.project_id == project_id,
        RAGEvaluation.created_at >= datetime.combine(start_date, datetime.min.time(), tzinfo=timezone.utc)
    ).group_by(
        cast(RAGEvaluation.created_at, Date)
    ).order_by(
        cast(RAGEvaluation.created_at, Date)
    )
    
    trend_res = await db.execute(trend_stmt)
    db_trends = {row.eval_date: row for row in trend_res.all()}
    
    trends = []
    for i in range(14):
        day = start_date + timedelta(days=i)
        if day in db_trends:
            db_row = db_trends[day]
            trends.append({
                "date": day.isoformat(),
                "faithfulness": round(float(db_row.avg_f or 0.0), 3),
                "answer_relevance": round(float(db_row.avg_r or 0.0), 3),
                "retrieval_precision": round(float(db_row.avg_p or 0.0), 3)
            })
        else:
            trends.append({
                "date": day.isoformat(),
                "faithfulness": 0.0,
                "answer_relevance": 0.0,
                "retrieval_precision": 0.0
            })

    return {
        "summary": {
            "faithfulness": round(avg_f, 3),
            "answer_relevance": round(avg_r, 3),
            "retrieval_precision": round(avg_p, 3),
            "total_evaluations": total
        },
        "trends": trends
    }

@router.get("/logs")
async def get_evaluation_logs(
    project_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not project_id:
        raise HTTPException(status_code=400, detail="Project ID is required.")
        
    offset = (page - 1) * limit
    
    # Fetch paginated evaluations
    stmt = select(RAGEvaluation).where(
        RAGEvaluation.project_id == project_id
    ).order_by(
        desc(RAGEvaluation.created_at)
    ).offset(offset).limit(limit)
    
    res = await db.execute(stmt)
    records = res.scalars().all()
    
    # Fetch total count
    count_stmt = select(func.count(RAGEvaluation.id)).where(RAGEvaluation.project_id == project_id)
    count_res = await db.execute(count_stmt)
    total_count = count_res.scalar() or 0
    
    logs = []
    for r in records:
        logs.append({
            "id": str(r.id),
            "query": r.query,
            "answer": r.answer,
            "faithfulness": r.faithfulness,
            "answer_relevance": r.answer_relevance,
            "retrieval_precision": r.retrieval_precision,
            "created_at": r.created_at.isoformat() if r.created_at else None
        })
        
    return {
        "logs": logs,
        "total_count": total_count,
        "page": page,
        "limit": limit
    }
