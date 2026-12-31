from fastapi import APIRouter, HTTPException, status, Query
from sqlalchemy.orm import Session
from fastapi import Depends
from typing import Literal
from core.security import CurrentUser, require_developer, require_master
from services.metadata_permissions import annotate_permissions
from repository.database import get_db
from schemas.word import (
    WordReturn,
    WordCreate,
    WordListReturn,
    WordUpdate,
    physical_pattern,
)
from services.word import (
    select_words,
    select_word,
    create,
    update,
    delete,
    validity_check,
)
from exceptions.word import (
    WordNotFoundException,
    WordAlreadyExist,
    WordIsForbiddenWord,
    DTypeNotInCommonCode,
    DSizeRequired,
)
from schemas.word_search import WordSearchRequest, WordSearchResponse
from services.word_search import search_words

# 웹페이지에서 구현하고 싶은 기능

# 목록 + 페이지네이션
# 탭 => 전체 / 도메인 Y / 도메인 N
# 검색 => 논리명,물리명 선택해서 검색어 입력 => 타겟 단어 나오게
# 데이터 타입의 종류를 선택하면 해당 데이터 타입의 값들 나오게 (검색기능과 별개로 존재)
# 단어 등록, 수정, 삭제
# 등록 폼에서 중복&금지어 확인 => "이미 있는 단어", "금지어" 띄어주기
# TB_WORD 에 존재하는 단어들 순서대로 고르면 물리명이 자동으로 생성되게 해주기 (CUST_ID)
# => 마지막 글자가 도메인 Y 글자면 도메인 단어의 타입/사이즈로 자동 선택되서 보여주기
# -----------------------------------------
# 시간 남을때 추가로 구현하고 싶은 기능

# 컬럼 용어 테이블이 생긴다면 TB_WORD에서 한 단어를 선택하면 그 단어를 사용하는 컬럼 용어 목록을 보여주기
# 정렬 바꾸기 : 등록 최신순, 논리명 가나다 순으로 클릭하면 단어 리스트가 새로 보이게
# 엑셀 다운로드 할수 있는 기능 추가하기 등등


word_router = APIRouter(tags=["Words"])


# Static route must precede /{id}. Explicit role dependency also protects isolated mounts.
@word_router.post("/ai-search", response_model=WordSearchResponse,
                  dependencies=[Depends(require_developer)])
def ai_search_words(data: WordSearchRequest, db: Session = Depends(get_db)):
    return search_words(db, data.query)


# CRUD 구현하기
# 목록 조회 : GET + /words
# 상세 조회 : GET + /words/{id}
# 등록 : POST + /words
# 수정 : PUT + /words/{id}
# 삭제 : DELETE + /words/{id}


# 목록 조회 = 단어 리스트 조회
# GET + http://localhost:8000/dict/words
@word_router.get("", response_model=WordListReturn)
async def get_Words(
    user: CurrentUser,
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1, le=100),
    size: int = Query(default=10, ge=1, le=100),
    criteria: Literal["", "LOGICAL", "PHYSICAL"] = "",
    keyword: str = "",
    data_type: str | None = None,
    domain_yn: Literal["Y", "N"] | None = None,
):
    word_results = select_words(
        db=db,
        page=page,
        size=size,
        criteria=criteria,
        keyword=keyword,
        data_type=data_type,
        domain_yn=domain_yn,
    )
    annotate_permissions(db, "word", word_results["items"], user)
    return word_results


# 물리명 유효성 체크해주는 router
# GET + http://localhost:8000/dict/words/check
# 체크하려는 물리명 값을 받아야함
# http://localhost:8000/dict/words/check?physical_nm=CUST 의 형식으로 들어오기때문에 query string을 받아야함.
@word_router.get("/check", response_model=bool)
async def get_Availability(
    physical_nm: str = Query(pattern=physical_pattern),
    db: Session = Depends(get_db),
):
    try:
        validity_check(db=db, physical_nm=physical_nm)
        return True
    except WordAlreadyExist:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="이미 존재하는 물리명입니다."
        )
    except WordIsForbiddenWord:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="금지어입니다."
        )


# 상세 조회 = 단어 하나 조회
# GET + http://localhost:8000/dict/words/{id}
@word_router.get("/{id}", response_model=WordReturn)
async def get_word(id: int, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        target_word = select_word(db=db, id=id)
    except WordNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 단어가 없습니다."
        )
    annotate_permissions(db, "word", [target_word], user)
    return target_word


# 등록 : POST + /words
# POST + http://localhost:8000/dict/words
@word_router.post(
    "",
    dependencies=[Depends(require_master)],
    response_model=dict,
)
async def post_word(data: WordCreate, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        new_word = create(db=db, data=data, user=user)
    except DTypeNotInCommonCode:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="등록할 단어의 dType이 허용되지 않은 값입니다.",
        )
    except DSizeRequired:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="등록할 단어의 사이즈를 입력해주세요.",
        )
    except WordAlreadyExist:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="이미 존재하는 단어입니다."
        )
    except WordIsForbiddenWord:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="금지된 단어입니다."
        )

    return {"message": f"{new_word.id}이 등록되었습니다."}


# 수정 : PUT + /words/{id}
# PUT + http://localhost:8000/dict/words/{id}
@word_router.put(
    "/{id}",
    dependencies=[Depends(require_developer)],
    response_model=dict,
)
async def put_word(id: int, updated_word: WordUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        target_word_id = update(db=db, id=id, data=updated_word, user=user)
    except WordNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 단어가 존재하지 않습니다.",
        )
    except WordAlreadyExist:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="수정할 단어는 이미 등록된 단어입니다.",
        )
    except WordIsForbiddenWord:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="해당 물리명은 금지된 물리명입니다.",
        )
    except DTypeNotInCommonCode:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="수정하려는 단어의 dType이 허용되지 않은 값입니다.",
        )
    except DSizeRequired:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="수정할 단어의 사이즈를 입력해주세요.",
        )

    return {"message": f"{target_word_id}가 수정되었습니다."}


# 삭제 : DELETE + /words/{id}
@word_router.delete(
    "/{id}",
    dependencies=[Depends(require_developer)],
    response_model=dict,
)
async def delete_word(id: int, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        target_word_id = delete(db=db, id=id, user=user)
    except WordNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 단어가 존재하지 않습니다.",
        )
    return {"message": f"{target_word_id}번 단어가 삭제되었습니다"}
