from fastapi import APIRouter, Query
from services.schema_service import get_full_schema, get_table_preview

router = APIRouter()

@router.get("/")
async def get_schema():
    return get_full_schema()

@router.get("/table/{table_name}")
async def preview_table(table_name: str, limit: int = Query(50, le=200)):
    return get_table_preview(table_name, limit)