from sqlalchemy import text
from database import engine
from safety import is_ddl
import time
from typing import Dict, Any

def execute_query(sql: str) -> Dict[str, Any]:
    start_time = time.time()

    with engine.connect() as conn:
        result = conn.execute(text(sql))
        conn.commit()

        elapsed_ms = int((time.time() - start_time) * 1000)

        # DDL statements (CREATE, ALTER, DROP, TRUNCATE) return no rows
        if is_ddl(sql):
            return {
                "success": True,
                "rows_affected": 0,
                "execution_time_ms": elapsed_ms,
                "columns": [],
                "rows": [],
                "message": f"DDL statement executed successfully in {elapsed_ms}ms"
            }

        # DML with no result set (INSERT, UPDATE, DELETE)
        try:
            columns = list(result.keys())
            rows = [list(row) for row in result.fetchall()]
            rows_affected = len(rows) if rows else (
                result.rowcount if result.rowcount != -1 else 0
            )
        except Exception:
            columns = []
            rows = []
            rows_affected = result.rowcount if result.rowcount != -1 else 0

    return {
        "success": True,
        "rows_affected": rows_affected,
        "execution_time_ms": elapsed_ms,
        "columns": columns,
        "rows": rows,
        "message": f"Query executed successfully in {elapsed_ms}ms"
    }