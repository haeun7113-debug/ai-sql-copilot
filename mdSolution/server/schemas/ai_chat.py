from pydantic import BaseModel, ConfigDict, Field, field_validator
from schemas.copilot import CopilotRequest

class AiChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=2, max_length=2000)
    conversation_id: str | None = None

    @field_validator("question")
    @classmethod
    def reject_identifiers(cls, value):
        return CopilotRequest.reject_identifiers(value)

class AiChatResponse(BaseModel):
    mode: str = "mock"
    question: str
    stages: list[str]
    sql_example: str
    executed: bool = False
    rows: list[dict]
    summary: str
