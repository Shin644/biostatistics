"""FastAPI application entrypoint for Biostatistics Lab."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import labs, session, teacher
from app.schemas import HealthResponse


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables on server startup."""
    init_db()
    yield


app = FastAPI(
    title="Biostatistics Lab API",
    description="《生物统计附试验设计》交互式实验教学平台 Phase 1 后端服务",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(session.router)
app.include_router(labs.router)
app.include_router(teacher.router)


@app.get("/api/health", response_model=HealthResponse, tags=["system"])
def health_check() -> HealthResponse:
    """Service liveness endpoint."""
    return HealthResponse(status="ok", service="biostatistics-lab-api")
