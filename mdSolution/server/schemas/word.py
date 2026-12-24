from pydantic import BaseModel, Field, ConfigDict, field_validator
from typing import Literal
from datetime import datetime


# input, output 타입 정리하기


# front에서 새로운 단어 생성하고 싶을때의 타입
# 도메인 여부의 기본값은 일단 "N" 으로 정함.

# 논리명은 반드시 한글만, 물리명은 영문 2-10 글자만
logical_pattern = r"^[가-힣]+$"
physical_pattern = r"^[A-Za-z]{2,10}$"

# DB 컬럼(TB_WORD.DES)이 VARCHAR2(500 BYTE) => 한글은 1글자 3바이트라 글자 수가 아닌 바이트로 재야 함
DES_MAX_BYTES = 500


def check_des_bytes(des: str) -> str:
    if len(des.encode("utf-8")) > DES_MAX_BYTES:
        raise ValueError(f"설명은 {DES_MAX_BYTES}바이트를 넘을 수 없습니다.")
    return des


# DB 컬럼(TB_WORD.DATA_SIZE)이 NUMBER(10) => 10자리까지만 저장 가능
DATA_SIZE_MAX = 9_999_999_999


class WordCreate(BaseModel):
    # 문자열 필두의 맨앞, 맨뒤 공백을 완전히 제거함.
    model_config = ConfigDict(str_strip_whitespace=True)
    logical_nm: str = Field(min_length=1, max_length=33, pattern=logical_pattern)
    physical_nm: str = Field(pattern=physical_pattern)
    data_type: str
    data_size: int | None = Field(default=None, ge=1, le=DATA_SIZE_MAX)
    domain_yn: Literal["Y", "N"] = "N"
    des: str = Field(min_length=1)

    # 공백 제거, min_length 검사가 끝난 값으로 바이트 길이 검사
    @field_validator("des")
    @classmethod
    def des_bytes(cls, des: str) -> str:
        return check_des_bytes(des)


# front에서 단어 수정하고 싶을때의 타입
# 사이즈 제외하고는 다 str 형태로 받아올것임
# 도메인 여부는 Y, N 둘중 하나
class WordUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    logical_nm: str = Field(min_length=1, max_length=33, pattern=logical_pattern)
    physical_nm: str = Field(pattern=physical_pattern)
    data_type: str
    data_size: int | None = Field(default=None, ge=1, le=DATA_SIZE_MAX)
    domain_yn: Literal["Y", "N"]
    des: str = Field(min_length=1)

    # 공백 제거, min_length 검사가 끝난 값으로 바이트 길이 검사
    @field_validator("des")
    @classmethod
    def des_bytes(cls, des: str) -> str:
        return check_des_bytes(des)


# front에 리턴해줄 타입 정의
# 단어 하나의 정보를 리턴
class WordReturn(BaseModel):
    can_edit: bool = False
    id: int
    logical_nm: str
    physical_nm: str
    data_type: str
    data_size: int | None = None
    domain_yn: str
    des: str
    created_dt: datetime | None = None
    updated_dt: datetime | None = None


# 여러개의 단어들을 동시에 리턴 (페이지 생성을 위한 정보들 포함)
class WordListReturn(BaseModel):
    items: list[WordReturn]
    total: int
    page: int
    size: int
    total_pages: int
    criteria: str
    keyword: str
    data_type: str | None = None
    domain_yn: Literal["Y", "N"] | None = None
