import re
from pydantic import BaseModel, ConfigDict, Field, field_validator


class WordSearchRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    query: str = Field(min_length=2, max_length=200)

    @field_validator("query")
    @classmethod
    def no_personal_identifiers(cls, value):
        if re.search(r"@|\d[\d\s()+-]{6,}\d|https?://", value):
            raise ValueError("개인정보나 연락처 대신 업무 개념만 입력해주세요.")
        return value


class WordSearchItem(BaseModel):
    id: int
    logical_nm: str
    physical_nm: str
    des: str
    reason: str


class WordSearchResponse(BaseModel):
    items: list[WordSearchItem]
    message: str
    candidate_count: int
    truncated: bool
    notice: str = ""
