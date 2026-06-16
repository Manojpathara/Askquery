from sqlalchemy import text
from database import get_engine
import current_db
from typing import Dict, List, Any
def get_full_schema() -> Dict[str, Any]:
    schema_data = {"databases": {}}

    engine = get_engine(
    current_db.CURRENT_DATABASE
)

    with engine.connect() as conn:
        # Get current database
        db_name = conn.execute(text("SELECT DATABASE()")).scalar()

        # Get tables
        tables = conn.execute(text(
            "SELECT TABLE_NAME FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA = :db"
        ), {"db": db_name}).fetchall()

        for (table_name,) in tables:
            # Get columns
            columns = conn.execute(text(
                "SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_KEY, EXTRA "
                "FROM information_schema.COLUMNS "
                "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = :table "
                "ORDER BY ORDINAL_POSITION"
            ), {"db": db_name, "table": table_name}).fetchall()

            # Get foreign keys
            fks = conn.execute(text(
                "SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME "
                "FROM information_schema.KEY_COLUMN_USAGE "
                "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = :table "
                "AND REFERENCED_TABLE_NAME IS NOT NULL"
            ), {"db": db_name, "table": table_name}).fetchall()

            schema_data["databases"].setdefault(db_name, {"tables": {}})
            schema_data["databases"][db_name]["tables"][table_name] = {
                "columns": [
                    {
                        "name": col[0],
                        "type": col[1],
                        "nullable": col[2] == "YES",
                        "key": col[3],
                        "extra": col[4]
                    }
                    for col in columns
                ],
                "foreign_keys": [
                    {
                        "column": fk[0],
                        "references_table": fk[1],
                        "references_column": fk[2]
                    }
                    for fk in fks
                ]
            }

    return schema_data

def get_schema_as_text() -> str:
    schema = get_full_schema()
    lines = []
    for db_name, db_data in schema["databases"].items():
        lines.append(f"Database: {db_name}")
        for table_name, table_data in db_data["tables"].items():
            lines.append(f"\nTable: {table_name}")
            for col in table_data["columns"]:
                pk = " PRIMARY KEY" if col["key"] == "PRI" else ""
                lines.append(f"  - {col['name']} ({col['type']}){pk}")
            for fk in table_data["foreign_keys"]:
                lines.append(
                    f"  FK: {fk['column']} -> "
                    f"{fk['references_table']}.{fk['references_column']}"
                )
    return "\n".join(lines)

def get_table_preview(table_name: str, limit: int = 50):
    engine = get_engine(
    current_db.CURRENT_DATABASE
)

    with engine.connect() as conn:
        result = conn.execute(
            text(f"SELECT * FROM `{table_name}` LIMIT :limit"),
            {"limit": limit}
        )
        columns = list(result.keys())
        rows = [list(row) for row in result.fetchall()]
    return {"columns": columns, "rows": rows}