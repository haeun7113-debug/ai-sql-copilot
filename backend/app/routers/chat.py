from fastapi import APIRouter
from app.schemas.chat import ChatRequest, ChatResponse
from app.pipelines.query_pipeline import run
router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("/query", response_model=ChatResponse)
def query(request: ChatRequest):
    return run(request.question)
