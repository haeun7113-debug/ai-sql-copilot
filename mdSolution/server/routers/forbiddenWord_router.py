from fastapi import APIRouter, Depends, HTTPException, status
from repository.database import get_db
from sqlalchemy import text
from sqlalchemy.orm import Session
from core.security import CurrentUser, require_master, require_developer
from services.metadata_permissions import annotate_permissions
from schemas.word_search import WordSearchRequest, WordSearchResponse
from services.forbidden_search import search_forbidden


from schemas.forbiddenWord import (
    ForbiddenWordUpSert,
    ForbiddenWordListReturn,
    ForbiddenWordReturn,
)
from services.forbiddenWord_service import select_all, create, select_one, update
from repository.database import get_db
from repository.models.forbiddenWord_model import ForbiddenWord
from exceptions.forbiddenWord_exception import (
    ForbiddenWordCreateException,
    ForbiddenWordNotFoundException,
)

forbiddenWord_router = APIRouter(tags=["ForbiddenWord"])


@forbiddenWord_router.post("/ai-search", response_model=WordSearchResponse,
                           dependencies=[Depends(require_developer)])
def ai_search_forbidden(data: WordSearchRequest, db: Session = Depends(get_db)):
    return search_forbidden(db, data.query)


# 전체 조회 : GET+ http://localhost:8000/dict/forbiddenWords
@forbiddenWord_router.get("", response_model=ForbiddenWordListReturn)
async def get_forbiddenWords(
    user: CurrentUser,
    db: Session = Depends(get_db),
    page: int = 1,
    size: int = 10,
    criteria: str = "",
    keyword: str = "",
):
    result = select_all(db=db, page=page, size=size, criteria=criteria, keyword=keyword)
    annotate_permissions(db, "forbidden", result["items"], user)
    return result


# 하나 추가 : POST+ http://localhost:8000/dict/forbiddenWords
@forbiddenWord_router.post(
    "",
    dependencies=[Depends(require_master)],
    response_model=dict,
)
async def post_forbiddenWord(
    data: ForbiddenWordUpSert,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    # boards -> board
    try:
        new_forbiddenWord = create(db=db, data=data, user=user)
    except ForbiddenWordCreateException:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="금지어 등록에 실패했습니다.",
        )

    return {"message": f"{new_forbiddenWord.id}번이 삽입되었습니다"}


# # 하나만 조회 : GET+ http://localhost:8000/dict/forbiddenWord/{id}
@forbiddenWord_router.get("/{id}", response_model=ForbiddenWordReturn)
async def get_forbiddenWord(id: int, user: CurrentUser, db: Session = Depends(get_db)):
    try:
        forbiddenWord = select_one(db=db, id=id)
    except ForbiddenWordNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 금지어가 없습니다."
        )
    annotate_permissions(db, "forbidden", [forbiddenWord], user)
    return forbiddenWord


# 하나만 수정 : PUT+ http://localhost:8000/boards/1 + 수정데이터
@forbiddenWord_router.put(
    "/{id}",
    dependencies=[Depends(require_master)],
    response_model=dict,
)
async def put_forbiddenWord(
    id: int, data: ForbiddenWordUpSert, user: CurrentUser, db: Session = Depends(get_db)
):
    try:
        target_id = update(db=db, id=id, data=data, user=user)
    except ForbiddenWordNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 금지어가 없습니다."
        )
    return {"message": f"{target_id}번이 수정되었습니다."}


# # 하나만 삭제 : DELETE+ http://localhost:8000/boards/1
# @board_router.delete("/{id}", response_model=dict)
# async def delete_board(
#     id: int,
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_user),
# ):
#     try:
#         target_id = delete(db=db, id=id, user_id=current_user.user_id)
#     except BoardNotFoundException:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND, detail="찾는 board가 없습니다."
#         )
#     except BoardPermissionException:
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="본인 글만 삭제할 수 있습니다.",
#         )
#     return {"message": f"{target_id}번이 삭제되었습니다."}
