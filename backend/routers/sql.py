from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from schemas import GenerateRequest, GenerateResponse, ExecuteRequest, ExecuteResponse
from services.ai_service import generate_sql
from services.query_service import execute_query
from services.schema_service import get_schema_as_text
from services import history_service
from safety import analyze_safety, is_injection_attempt
from websocket_manager import manager
import models

router = APIRouter()

@router.post("/generate", response_model=GenerateResponse)
async def generate_sql_endpoint(request: GenerateRequest, db: Session = Depends(get_db)):
    schema_context = get_schema_as_text()

    result = generate_sql(request.natural_language, schema_context)
    risk, warnings = analyze_safety(result["query"])

    # Override risk if our safety layer detects higher risk
    if risk == "high" and result.get("risk_level") != "high":
        result["risk_level"] = "high"

    # Save to history as pending
    history_entry = history_service.create_entry(db, {
        "natural_language": request.natural_language,
        "generated_sql": result["query"],
        "explanation": result.get("explanation", ""),
        "risk_level": result["risk_level"],
        "status": "pending"
    })

    await manager.broadcast("query_generated", {
        "query": result["query"],
        "risk_level": result["risk_level"],
        "history_id": history_entry.id
    })

    return GenerateResponse(
        query=result["query"],
        explanation=result.get("explanation", ""),
        risk_level=result["risk_level"]
    )

@router.post("/execute", response_model=ExecuteResponse)
async def execute_sql_endpoint(request: ExecuteRequest, db: Session = Depends(get_db)):
    if is_injection_attempt(request.sql):
        raise HTTPException(status_code=400, detail="SQL injection attempt detected")

    risk, warnings = analyze_safety(request.sql)

    await manager.send_log(f"Executing query (risk: {risk}): {request.sql[:80]}...", "info")

    try:
        result = execute_query(request.sql)
    except Exception as e:
        await manager.send_log(f"Query failed: {str(e)}", "error")
        raise HTTPException(status_code=500, detail=str(e))

    if request.history_id:
        history_service.mark_executed(db, request.history_id, result)

    await manager.broadcast("query_executed", {
        "rows_affected": result["rows_affected"],
        "execution_time_ms": result["execution_time_ms"]
    })
    await manager.broadcast("schema_refresh", {})

    return ExecuteResponse(**result)