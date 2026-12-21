from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from repository.database import get_db
from core.security import require_master
from schemas.notice import (
    NoticeCreate,
    NoticeUpdate,
    NoticeResponse,
    NoticePageResponse,
    NoticeAdjacentResponse,
)
from services.notice import (
    select_all,
    select_one,
    select_adjacent,
    update_views,
    create,
    update,
    delete,
)
from exceptions.notice import NoticeNotFoundException

notice_router = APIRouter(tags=["Notice"])

# 로그인 회원은 조회할 수 있고 마스터만 공지사항을 관리할 수 있다.
# TB_NOTICE 에는 작성자 컬럼이 없음 → 화면에서는 작성자를 모두 "게스트"로 표시


# 전체 조회 + 검색 : GET http://localhost:8000/notices?page=1&size=10&criteria=t&keyword=
# page 는 1 이상, size 는 1~100 → 범위를 벗어나면 422
# (size=0 이면 전체 페이지 수 계산에서 0으로 나누게 되고, page=0 이면 offset 이 음수가 됨)
@notice_router.get("", response_model=NoticePageResponse)
async def get_notices(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=10, ge=1, le=100),
    criteria: str = "",
    keyword: str = "",
):
    return select_all(db=db, page=page, size=size, criteria=criteria, keyword=keyword)


# 이전글 / 다음글 : GET http://localhost:8000/notices/1/adjacent
@notice_router.get("/{id}/adjacent", response_model=NoticeAdjacentResponse)
async def get_notice_adjacent(id: int, db: Session = Depends(get_db)):
    try:
        return select_adjacent(db=db, id=id)
    except NoticeNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 공지사항이 없습니다."
        )


# 하나만 조회 + 조회수 증가 : GET http://localhost:8000/notices/1
# 수정 화면처럼 글을 "읽는" 게 아니라 불러오기만 할 때 : GET /notices/1?count_view=false → 조회수 그대로
@notice_router.get("/{id}", response_model=NoticeResponse)
async def get_notice(id: int, count_view: bool = True, db: Session = Depends(get_db)):
    try:
        notice = select_one(db=db, id=id)
        if count_view:
            update_views(db=db, notice=notice)
    except NoticeNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 공지사항이 없습니다."
        )
    return notice


# 하나 추가 : POST http://localhost:8000/notices + 삽입할 내용
@notice_router.post("", response_model=dict, dependencies=[Depends(require_master)])
async def post_notice(
    data: NoticeCreate,
    db: Session = Depends(get_db),
):
    new_notice = create(db=db, data=data)
    return {"message": f"{new_notice.id}번이 삽입되었습니다.", "id": new_notice.id}


# 하나만 수정 : PUT http://localhost:8000/notices/1 + 수정데이터
@notice_router.put("/{id}", response_model=dict, dependencies=[Depends(require_master)])
async def put_notice(
    id: int,
    data: NoticeUpdate,
    db: Session = Depends(get_db),
):
    try:
        target_id = update(db=db, id=id, data=data)
    except NoticeNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 공지사항이 없습니다."
        )
    return {"message": f"{target_id}번이 수정되었습니다."}


# 하나만 삭제 : DELETE http://localhost:8000/notices/1
@notice_router.delete("/{id}", response_model=dict, dependencies=[Depends(require_master)])
async def delete_notice(
    id: int,
    db: Session = Depends(get_db),
):
    try:
        target_id = delete(db=db, id=id)
    except NoticeNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 공지사항이 없습니다."
        )
    return {"message": f"{target_id}번이 삭제되었습니다."}
