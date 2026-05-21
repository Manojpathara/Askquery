from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime
from models import RiskLevel

class GenerateRequest(BaseModel):
    natural_language: str
    database_name: Optional[str] = None

class GenerateResponse(BaseModel):
    query: str
    explanation: str
    risk_level: RiskLevel

class ExecuteRequest(BaseModel):
    sql: str
    history_id: Optional[int] = None

class ExecuteResponse(BaseModel):
    success: bool
    rows_affected: int
    execution_time_ms: int
    columns: List[str]
    rows: List[List[Any]]
    message: str

class SaveQueryRequest(BaseModel):
    name: str
    sql: str
    description: Optional[str] = None

class QueryHistorySchema(BaseModel):
    id: int
    natural_language: str
    generated_sql: str
    risk_level: RiskLevel
    status: str
    rows_affected: int
    execution_time_ms: int
    created_at: datetime

    class Config:
        from_attributes = True