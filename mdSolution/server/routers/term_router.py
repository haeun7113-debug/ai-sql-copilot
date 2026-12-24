from fastapi import APIRouter, HTTPException, status, Query
from sqlalchemy.orm import Session
from fastapi import Depends
from typing import Literal
from core.security import CurrentUser, require_developer
from repository.database import get_db
from schemas.term import TermReturn, TermCreate, TermListReturn, TermUpdate
from services.term import create_term, select_terms
from exceptions.term import (
    TermWordNotFound,
    TermNotFoundException,
    TermNameTooLong,
    TermAlreadyExist,
    LastWordNotDomain,
)

term_router = APIRouter(tags=["Terms"])

# TODO: 위 auth_router 는 user_router 복붙 흔적 -> term_router = APIRouter(tags=["Terms"]) 로 바꾸기
# TODO: word_router.py 처럼 엔드포인트 작성 (prefix 는 main.py 에서 /dict/terms)
#   - GET ""        : page(default 1, ge=1), size(default 10, ge=1), keyword -> select_terms
#   - GET "/{id}"   : select_term
#   - POST ""       : TermCreate -> create_term
#   - PUT "/{id}"   : TermUpdate -> update_term
#   - DELETE "/{id}": delete_term
# TODO: 예외 -> HTTPException 매핑 (메시지는 한글로)
#   - TermNotFoundException, TermWordNotFound -> 404
#   - LastWordNotDomain -> 400
#   - TermAlreadyExist -> 409
#   - TermNameTooLong -> 422


# 용어 리스트 라우터
# GET : ""
@term_router.get("", response_model=TermListReturn)
async def get_terms(
    page: int = Query(default=1, ge=1, le=100),
    size: int = Query(default=10, ge=1, le=100),
    criteria: Literal["", "LOGICAL", "PHYSICAL"] = "",
    keyword: str = "",
    db: Session = Depends(get_db),
):
    term_results = select_terms(
        db=db, page=page, size=size, criteria=criteria, keyword=keyword
    )
    return term_results


# 일단 용어 생성 POST 만 먼저 구현하기
# 프론트에서 단어를 조합하여 용어를 만들면 서버에서 그거 리턴해주기
@term_router.post(
    "",
    dependencies=[Depends(require_developer)],
    response_model=TermReturn,
)
async def post_term(data: TermCreate, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        # new_term = create_term(db=db, data=data)
        new_term = create_term(db=db, data=data, user=user)
    except TermWordNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="존재하지 않는 단어가 포함되어 있습니다.",
        )
    except LastWordNotDomain:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="마지막 단어는 도메인 단어여야 합니다.",
        )
    except TermNameTooLong:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="용어 이름이 200바이트를 넘습니다.",
        )
    except TermAlreadyExist:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="이미 존재하는 용어입니다."
        )

    return new_term
