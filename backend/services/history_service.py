from sqlalchemy.orm import Session
from models import QueryHistory, SavedQuery
from schemas import SaveQueryRequest
from typing import Dict, Any

def create_entry(db: Session, data: Dict[str, Any]) -> QueryHistory:
    entry = QueryHistory(**data)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry

def mark_executed(db: Session, entry_id: int, result: Dict[str, Any]):
    entry = db.query(QueryHistory).filter(QueryHistory.id == entry_id).first()
    if entry:
        entry.status = "executed"
        entry.rows_affected = result["rows_affected"]
        entry.execution_time_ms = result["execution_time_ms"]
        db.commit()

def get_history(db: Session, limit: int = 50):
    return db.query(QueryHistory).order_by(
        QueryHistory.created_at.desc()
    ).limit(limit).all()

def delete_entry(db: Session, entry_id: int):
    db.query(QueryHistory).filter(QueryHistory.id == entry_id).delete()
    db.commit()

def save_query(db: Session, request: SaveQueryRequest) -> SavedQuery:
    saved = SavedQuery(
        name=request.name,
        sql=request.sql,
        description=request.description
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return saved

def get_saved_queries(db: Session):
    return db.query(SavedQuery).order_by(SavedQuery.created_at.desc()).all()