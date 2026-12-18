# ERD 만들기 위한 정의
from pydantic import BaseModel

class erdColumnResponse(BaseModel):
    column_seq: int
    column_nm: str
    column_comment: str | None = None
    data_type: str
    data_length: int | None = None
    null_yn: str | None = None
    py_yn: str | None = None


class erdTableResponse(BaseModel):
    table_nm: str
    table_comment: str | None = None
    columns: list[erdColumnResponse]
