from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from routers import (
    sql,
    schema,
    history,
    ws,
    database_manager
)
from database import Base, get_engine
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI SQL Generator",
    description="AI-powered MySQL query generation platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create internal tables (query history, saved queries)
Base.metadata.create_all(bind=get_engine())

# Routers
app.include_router(sql.router, prefix="/api/sql", tags=["SQL"])
app.include_router(schema.router, prefix="/api/schema", tags=["Schema"])
app.include_router(history.router, prefix="/api/history", tags=["History"])
app.include_router(ws.router, prefix="/ws", tags=["WebSocket"])
app.include_router(
    database_manager.router,
    prefix="/api/database",
    tags=["Database"]
)
app.include_router(
    database_manager.router,
    prefix="/database",
    tags=["Database"]
)

# Serve frontend
app.mount("/", StaticFiles(directory="../frontend", html=True), name="frontend")