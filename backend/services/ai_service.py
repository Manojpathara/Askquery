from groq import Groq
import json
import re
import os
from typing import Dict

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

# Best Groq model for instruction-following / structured output
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

SYSTEM_PROMPT = """You are an expert MySQL database engineer. 
Your job is to convert natural language requests into precise, optimized MySQL queries.

Rules:
- Use ONLY valid MySQL syntax
- Use ONLY tables and columns that exist in the provided schema
- Never hallucinate table or column names
- Optimize queries for performance
- Always respond with a JSON object containing:
  {
    "query": "<the MySQL query>",
    "explanation": "<plain English explanation of what the query does>",
    "risk_level": "low|medium|high"
  }

Risk levels:
- low: SELECT queries, safe reads
- medium: INSERT, UPDATE with WHERE clause
- high: DELETE, DROP, TRUNCATE, ALTER, UPDATE without WHERE

Return ONLY the JSON object, no markdown fences."""

def generate_sql(natural_language: str, schema_context: str) -> Dict:
    prompt = f"""Database Schema:
{schema_context}

User Request: {natural_language}

Generate the appropriate MySQL query."""

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt}
        ],
        temperature=0.1,
        max_tokens=1000
    )

    raw = response.choices[0].message.content.strip()

    try:
        result = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback: strip markdown fences and retry
        cleaned = re.sub(r"```(?:json)?|```", "", raw).strip()
        try:
            result = json.loads(cleaned)
        except json.JSONDecodeError:
            # Last resort: extract first JSON object
            match = re.search(r'\{.*\}', cleaned, re.DOTALL)
            if match:
                result = json.loads(match.group())
            else:
                raise ValueError(f"Groq returned malformed response: {raw[:200]}")

    return result