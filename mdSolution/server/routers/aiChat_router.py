from fastapi import APIRouter
from schemas.ai_chat import AiChatRequest, AiChatResponse
from pipelines.query_pipeline import run_mock

aiChat_router = APIRouter(tags=["AI Copilot (Mock)"])

@aiChat_router.get("/health")
def health():
    return {"mode": "mock", "real_inference": False, "sql_execution": False}

@aiChat_router.post("/query", response_model=AiChatResponse)
def query(request: AiChatRequest):
    return run_mock(request.question)
