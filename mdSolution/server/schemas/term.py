# TODO: schemas/word.py 구조 참고해서 작성

# TODO: TermCreate
#   - word_ids: list[int] = Field(min_length=1)  -> 단어 1개 이상 필수 (services/term.py 규칙)
#   - term_desc: str | None = None
#   - term_nm / term_phy_nm / data_type / data_size 는 받지 않음 -> 서버가 단어 조합해서 만듦

# TODO: TermUpdate
#   - TermCreate 와 동일하게 word_ids, term_desc 받기

# TODO: TermReturn (응답용)
#   - id, term_nm, term_phy_nm, data_type, data_size, term_desc, created_dt, updated_dt
#   - model_config 는 response_model 로만 쓰면 생략 가능 (아래 TermReturn 주석 참고)

# TODO: TermListReturn
#   - WordListReturn 처럼 목록 + 전체 개수(페이지네이션용)


from pydantic import BaseModel, Field, ConfigDict, field_validator
from datetime import datetime

# DB 컬럼(TB_TERM.TERM_DESC)이 VARCHAR2(300 BYTE) => 한글은 1글자 3바이트라 바이트로 재야 함
TERM_DESC_MAX_BYTES = 300


def check_term_desc_bytes(term_desc: str) -> str:
    if len(term_desc.encode("utf-8")) > TERM_DESC_MAX_BYTES:
        raise ValueError(f"용어 설명은 {TERM_DESC_MAX_BYTES}바이트를 넘을 수 없습니다.")
    return term_desc


class TermCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    word_ids: list[int] = Field(min_length=1)
    term_desc: str = Field(min_length=1)

    @field_validator("term_desc")
    @classmethod
    def term_desc_bytes(cls, term_desc: str) -> str:
        return check_term_desc_bytes(term_desc)


class TermUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    word_ids: list[int] = Field(min_length=1)
    term_desc: str = Field(min_length=1)

    @field_validator("term_desc")
    @classmethod
    def term_desc_bytes(cls, term_desc: str) -> str:
        return check_term_desc_bytes(term_desc)


class TermReturn(BaseModel):
    id: int
    term_nm: str
    term_phy_nm: str
    data_type: str
    data_size: int | None
    term_desc: str
    created_dt: datetime
    updated_dt: datetime


# 페이지를 나눠서 줄지, 이걸 구현할지 말지 정해야 함
class TermListReturn(BaseModel):
    items: list[TermReturn]
    total: int
    page: int
    size: int
    total_pages: int
    criteria: str
    keyword: str
