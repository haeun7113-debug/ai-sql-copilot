from pydantic import BaseModel, Field
from typing import Literal
from datetime import datetime


class CodeEntry(BaseModel):
    code_nm: str
    code_val: str


# common_code 목록들 프론트로 보내주는 타입
class CommonCodeReturn(BaseModel):
    dType: list[CodeEntry]
    nmType: list[CodeEntry]
