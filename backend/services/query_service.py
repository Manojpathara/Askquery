from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from database import get_engine
import current_db
from safety import is_ddl
import time
from typing import Dict, Any


def execute_query(sql: str) -> Dict[str, Any]:
    """Execute a raw SQL statement against the currently selected database.

    Returns a dictionary with execution details on success. Raises SQLAlchemyError on failure
    to be handled by the API layer.
    """
    start_time = time.time()

    engine = get_engine(current_db.CURRENT_DATABASE)
    try:
        with engine.connect() as conn:
            result = conn.execute(text(sql))
            conn.commit()
    except SQLAlchemyError as e:
        # Propagate the original exception so the router can map it to a structured error response.
        raise e

    elapsed_ms = int((time.time() - start_time) * 1000)

    # DDL statements (CREATE, ALTER, DROP, TRUNCATE) return no rows
    if is_ddl(sql):
        return {
            "success": True,
            "rows_affected": 0,
            "execution_time_ms": elapsed_ms,
            "columns": [],
            "rows": [],
            "message": f"DDL statement executed successfully in {elapsed_ms}ms",
        }

    # DML statements that may return a result set (SELECT, etc.)
    try:
        columns = list(result.keys())
        rows = [list(row) for row in result.fetchall()]
        rows_affected = len(rows) if rows else (
            result.rowcount if result.rowcount != -1 else 0
        )
    except Exception:
        # Fallback for statements that do not produce a result set (INSERT, UPDATE, DELETE)
        columns = []
        rows = []
        rows_affected = result.rowcount if result.rowcount != -1 else 0

    return {
        "success": True,
        "rows_affected": rows_affected,
        "execution_time_ms": elapsed_ms,
        "columns": columns,
        "rows": rows,
        "message": f"Query executed successfully in {elapsed_ms}ms",
    }