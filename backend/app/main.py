import sys
from pathlib import Path

# FastAPI CLI 실행 시에도 저장소 최상위 ai 패키지를 불러온다.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, users, connections, metadata, chat, retrieval, sql, analysis, reports, admin
from app.core.config import settings

@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.app_mode != "mock":
        raise RuntimeError("Only mock mode is supported in this starter")
    yield

app = FastAPI(title="AI SQL Copilot", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["GET", "POST"], allow_headers=["Content-Type", "Authorization"])
for module in [auth, users, connections, metadata, chat, retrieval, sql, analysis, reports, admin]:
    app.include_router(module.router, prefix="/api")

@app.get("/api/health")
def health():
    return {"status": "ok", "mode": "mock"}

