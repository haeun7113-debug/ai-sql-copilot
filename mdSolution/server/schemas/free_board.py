from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime


# 본문(content)은 CLOB 이라 DB 제한은 없지만 너무 긴 글을 막기 위해 제한
CONTENT_MAX_LENGTH = 10000


# 작성 / 수정 모두 세 칸을 다 받음 (프론트 FreeBoardForm 이 항상 셋 다 보냄)
# str_strip_whitespace : 앞뒤 공백을 지운 뒤 글자 수 검사 → 공백만 입력하면 422
class FreeBoardSave(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=CONTENT_MAX_LENGTH)
    writer: str = Field(min_length=1, max_length=50)


class FreeBoardResponse(BaseModel):
    id: int
    title: str
    content: str
    writer: str
    views: int
    created_dt: datetime
    updated_dt: datetime


class FreeBoardPageResponse(BaseModel):
    items: list[FreeBoardResponse]
    total: int
    page: int
    size: int
    total_pages: int
