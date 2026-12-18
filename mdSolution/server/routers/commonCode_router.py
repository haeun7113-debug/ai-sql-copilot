from fastapi import APIRouter, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import Literal
from fastapi import Depends
from schemas.commonCode import CommonCodeReturn
from repository.database import get_db
from services.commonCode import select_commonCode



common_router = APIRouter(tags=["Common_Codes"])

# common_code 테이블에서 code_id 종류에 맞게 가져오면 됨
# GET + http://localhost:8000/dict/commonCode
@common_router.get("", response_model=CommonCodeReturn)
async def get_commonCode(db:Session=Depends(get_db)):
    commonCode_result = select_commonCode(db=db)
    return commonCode_result