import re
from typing import Tuple

# DDL statements that structurally modify the database
DDL_STATEMENTS = {
    "CREATE TABLE", "CREATE DATABASE", "CREATE INDEX", "CREATE VIEW",
    "ALTER TABLE", "DROP TABLE", "DROP DATABASE", "DROP INDEX", "DROP VIEW",
    "TRUNCATE", "RENAME TABLE",
}

DANGEROUS_PATTERNS = [
    (r'\bDROP\s+DATABASE\b',           "high",   "DROP DATABASE detected"),
    (r'\bDROP\s+TABLE\b',              "high",   "DROP TABLE detected"),
    (r'\bTRUNCATE\b',                  "high",   "TRUNCATE detected"),
    (r'\bDELETE\b(?!.*\bWHERE\b)',    "high",   "DELETE without WHERE clause"),
    (r'\bUPDATE\b(?!.*\bWHERE\b)',    "medium", "UPDATE without WHERE clause"),
    (r'\bDROP\s+INDEX\b',             "medium", "DROP INDEX detected"),
    (r'\bDROP\s+VIEW\b',              "medium", "DROP VIEW detected"),
    (r'\bALTER\s+TABLE\b',            "medium", "ALTER TABLE detected"),
    (r'\bCREATE\s+TABLE\b',           "medium", "CREATE TABLE detected"),
    (r'\bCREATE\s+DATABASE\b',        "medium", "CREATE DATABASE detected"),
    (r'\bCREATE\s+(UNIQUE\s+)?INDEX\b',"low",   "CREATE INDEX detected"),
    (r'\bCREATE\s+VIEW\b',            "low",    "CREATE VIEW detected"),
    (r'(--|;.*--|\/\*)',               "high",   "SQL injection pattern detected"),
]

def is_ddl(sql: str) -> bool:
    """Returns True if the query is a DDL statement (no result rows expected)."""
    first_word = sql.strip().upper()
    ddl_keywords = ("CREATE", "ALTER", "DROP", "TRUNCATE", "RENAME", "COMMENT")
    return any(first_word.startswith(kw) for kw in ddl_keywords)

def analyze_safety(sql: str) -> Tuple[str, list]:
    sql_upper = sql.upper()
    warnings = []
    max_risk = "low"

    for pattern, risk, message in DANGEROUS_PATTERNS:
        if re.search(pattern, sql_upper):
            warnings.append({"risk": risk, "message": message})
            if risk == "high":
                max_risk = "high"
            elif risk == "medium" and max_risk != "high":
                max_risk = "medium"

    return max_risk, warnings

def is_injection_attempt(sql: str) -> bool:
    injection_patterns = [
        r"('|\")\s*(OR|AND)\s*('|\"|\d)",
        r"UNION\s+SELECT",
        r";\s*(DROP|DELETE|INSERT|UPDATE)",
        r"--\s*$",
        r"\/\*.*\*\/",
        r"xp_cmdshell",
        r"EXEC\s*\(",
    ]
    for pattern in injection_patterns:
        if re.search(pattern, sql, re.IGNORECASE):
            return True
    return False