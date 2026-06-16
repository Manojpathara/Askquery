from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from database import server_engine, db_manager
import current_db
router = APIRouter()

@router.get("/list")
def list_databases():

    with server_engine.connect() as conn:
        result = conn.execute(
            text("SHOW DATABASES")
        )

        databases = [
            row[0]
            for row in result.fetchall()
        ]

    return {
        "databases": databases
    }

@router.post("/select")
def select_database(data: dict):
    db_name = data.get("database_name")
    if not db_name:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "MISSING_PARAMETER",
                "message": "database_name is required"
            }
        )
    try:
        db_manager.switch_database(db_name)
    except ValueError as e:
        error_msg = str(e)
        status_code = 400
        if error_msg == "Invalid credentials":
            status_code = 401
        elif error_msg == "Database does not exist":
            status_code = 404
        elif error_msg == "Connection timeout":
            status_code = 408
        elif error_msg == "Database server unavailable or connection error":
            status_code = 503
            
        raise HTTPException(
            status_code=status_code,
            detail={
                "error": error_msg.upper().replace(" ", "_"),
                "message": error_msg
            }
        )
    return {
        "success": True,
        "message": "Database switched successfully",
        "active_database": db_name
    }

@router.post("/switch")
def switch_database(data: dict):

    db_name = data.get("database_name")

    try:
        db_manager.switch_database(db_name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {
        "success": True,
        "current_database": db_name
    }
@router.post("/create")
def create_database(data: dict):

    db_name = data.get("database_name")

    with server_engine.connect() as conn:
        conn.execute(
            text(f"CREATE DATABASE `{db_name}`")
        )
        conn.commit()

    return {
        "success": True,
        "database": db_name
    }