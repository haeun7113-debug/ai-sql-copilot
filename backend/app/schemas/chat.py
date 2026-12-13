from pydantic import BaseModel, Field

class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    conversation_id: str | None = None

class ChatResponse(BaseModel):
    mode: str = "mock"
    question: str
    intent: dict
    candidates: list[str]
    sql: str
    validation: dict
    rows: list[dict]
    report: str
