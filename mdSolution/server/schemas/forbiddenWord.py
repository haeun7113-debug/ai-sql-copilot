# 금지어 사전 - 화면과 서버 사이에서 사용할 데이터의 규칙
from typing import Optional

from pydantic import BaseModel, Field, field_validator
from datetime import datetime

# 금지어 등록 수정
class ForbiddenWordUpSert(BaseModel):
    logical_nm: str = ""
    physical_nm: str = ""
    data_type: str = ""
    data_size: int | None = None
    domain_yn: str = ""
    des: str = ""

    @field_validator(
        "logical_nm",
        "physical_nm",
        "data_type",
        "domain_yn",
        "des",
        mode="before",
    )
    @classmethod
    def check_string_none(cls, v):
        return "" if v is None else v

    @field_validator("data_size", mode="before")
    @classmethod
    def check_size_none(cls, v):
        return 0 if v is None else v

# 프론트에 리턴
class ForbiddenWordReturn(BaseModel):
    can_edit: bool = False
    id: int
    logical_nm: str
    physical_nm: str
    data_type: Optional[str] = None
    data_size: Optional[int] = None
    domain_yn: Optional[str] = None
    des: Optional[str] = None
    create_dt: datetime | None = None
    update_dt: datetime | None = None

class ForbiddenWordListReturn(BaseModel):
    items: list[ForbiddenWordReturn]
    total: int
    page: int
    size: int
    total_pages: int
    criteria: str
    keyword: str
