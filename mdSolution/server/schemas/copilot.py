import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

Task = Literal["chat", "word", "term", "forbidden", "schema", "erd", "sql", "analysis", "report"]


class ConversationTurn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    question: str = Field(min_length=2, max_length=2000)
    answer: str = Field(min_length=1, max_length=3000)

    @field_validator("question", "answer")
    @classmethod
    def reject_identifiers(cls, value):
        return CopilotRequest.reject_identifiers(value)


class CopilotRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    task: Task = "chat"
    question: str = Field(min_length=2, max_length=2000)
    context: str = Field(default="", max_length=12000)
    history: list[ConversationTurn] = Field(default_factory=list, max_length=4)

    @field_validator("question", "context")
    @classmethod
    def reject_identifiers(cls, value):
        # Partial safeguard; personal information is prohibited regardless of detection.
        if re.search(r"[\w.+-]+@[\w.-]+|(?<!\d)01[016789][ -]?\d{3,4}[ -]?\d{4}(?!\d)|(?<!\d)\d{6}[ -]?[1-4]\d{6}(?!\d)", value):
            raise ValueError("개인정보 대신 업무 정의나 비식별 집계 통계를 입력해주세요.")
        return value


class CopilotResponse(BaseModel):
    mode: Literal["qwen", "dictionary", "guide"] = "qwen"
    model: str = "shared-qwen4"
    task: Task
    answer: str
    sql: str = ""
    executed: Literal[False] = False
    handoff: Task | None = None
