from pydantic import BaseModel, ConfigDict, field_validator
from datetime import datetime


# 제목은 DB 컬럼 크기에 맞춰 200자
# 본문(content)은 CLOB 이라 DB 제한은 없지만 너무 긴 글을 막기 위해 제한
TITLE_MAX_LENGTH = 200
CONTENT_MAX_LENGTH = 10000


# 빈칸 / 길이 검사 → 어긴 경우 화면에 그대로 보여줄 안내 문구로 에러
# (Field(max_length=...) 를 쓰면 "String should have at most 200 characters" 처럼 영어 문구가 나감)
def check_title(v: str) -> str:
    if not v:
        raise ValueError("제목을 입력해주세요.")
    if len(v) > TITLE_MAX_LENGTH:
        raise ValueError(
            f"제목은 {TITLE_MAX_LENGTH:,}자까지 입력할 수 있습니다. (현재 {len(v):,}자)"
        )
    return v


def check_content(v: str) -> str:
    if not v:
        raise ValueError("내용을 입력해주세요.")
    if len(v) > CONTENT_MAX_LENGTH:
        raise ValueError(
            f"내용은 {CONTENT_MAX_LENGTH:,}자까지 입력할 수 있습니다. (현재 {len(v):,}자)"
        )
    return v


class NoticeCreate(BaseModel):
    # 맨 앞, 맨 뒤 공백 제거 → 공백만 입력하면 빈칸으로 봄
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str
    content: str

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        return check_title(v)

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        return check_content(v)


class NoticeUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str | None = None
    content: str | None = None

    # None = 그 칸은 수정하지 않음 → 검사도 안 함
    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str | None) -> str | None:
        return v if v is None else check_title(v)

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str | None) -> str | None:
        return v if v is None else check_content(v)


class NoticeResponse(BaseModel):
    id: int
    title: str
    content: str
    views: int
    created_dt: datetime
    updated_dt: datetime


class NoticePageResponse(BaseModel):
    items: list[NoticeResponse]
    total: int
    page: int
    size: int
    total_pages: int
    criteria: str
    keyword: str


# 이전글 / 다음글 (없으면 null)
class NoticeAdjacentItem(BaseModel):
    id: int
    title: str


class NoticeAdjacentResponse(BaseModel):
    prev: NoticeAdjacentItem | None
    next: NoticeAdjacentItem | None
