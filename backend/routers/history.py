from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from services import history_service
from schemas import SaveQueryRequest

router = APIRouter()

@router.get("/")
def get_history(limit: int = Query(50, le=200), db: Session = Depends(get_db)):
    return history_service.get_history(db, limit)

@router.delete("/{entry_id}")
def delete_history_entry(entry_id: int, db: Session = Depends(get_db)):
    history_service.delete_entry(db, entry_id)
    return {"success": True}

@router.post("/saved")
def save_query(request: SaveQueryRequest, db: Session = Depends(get_db)):
    return history_service.save_query(db, request)

@router.get("/saved")
def get_saved_queries(db: Session = Depends(get_db)):
    return history_service.get_saved_queries(db)