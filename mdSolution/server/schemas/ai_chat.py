from pydantic import BaseModel, Field

class AiChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    conversation_id: str | None = None

class AiChatResponse(BaseModel):
    mode: str = "mock"
    question: str
    stages: list[str]
    sql_example: str
    executed: bool = False
    rows: list[dict]
    summary: str
