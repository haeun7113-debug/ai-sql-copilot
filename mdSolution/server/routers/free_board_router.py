from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Literal
from sqlalchemy.orm import Session
from repository.database import get_db
from schemas.free_board import FreeBoardSave, FreeBoardResponse, FreeBoardPageResponse
from services.free_board import (
    select_all,
    select_one,
    update_views,
    create,
    update,
    delete,
)
from exceptions.free_board import FreeBoardNotFoundException

free_board_router = APIRouter(tags=["FreeBoard"])

# 로그인 없이 누구나 조회/작성/수정/삭제 가능
# 작성자는 로그인 정보 대신 글쓰기 화면에서 입력한 이름(writer)을 저장


# 전체 조회 + 검색 + 정렬 : GET http://localhost:8000/dict/free-boards?page=1&size=10&criteria=tc&keyword=&sort=latest
# sort : latest = 최신순(기본값), views = 조회순
# page 는 1 이상, size 는 1~100 → 범위를 벗어나면 422
# (size=0 이면 전체 페이지 수 계산에서 0으로 나누게 되고, page=0 이면 offset 이 음수가 됨)
@free_board_router.get("", response_model=FreeBoardPageResponse)
async def get_free_boards(
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=10, ge=1, le=100),
    criteria: str = "",
    keyword: str = "",
    sort: Literal["latest", "views"] = "latest",
):
    return select_all(
        db=db, page=page, size=size, criteria=criteria, keyword=keyword, sort=sort
    )


# 하나만 조회 + 조회수 증가 : GET http://localhost:8000/dict/free-boards/1
# 수정 화면처럼 불러오기만 할 때 : GET /dict/free-boards/1?count_view=false → 조회수 그대로
@free_board_router.get("/{id}", response_model=FreeBoardResponse)
async def get_free_board(id: int, count_view: bool = True, db: Session = Depends(get_db)):
    try:
        board = select_one(db=db, id=id)
        if count_view:
            update_views(db=db, board=board)
    except FreeBoardNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 게시글이 없습니다."
        )
    return board


# 하나 추가 : POST http://localhost:8000/dict/free-boards + 삽입할 내용
@free_board_router.post("", response_model=dict)
async def post_free_board(data: FreeBoardSave, db: Session = Depends(get_db)):
    new_board = create(db=db, data=data)
    return {"message": f"{new_board.id}번이 삽입되었습니다", "id": new_board.id}


# 하나만 수정 : PUT http://localhost:8000/dict/free-boards/1 + 수정데이터
@free_board_router.put("/{id}", response_model=dict)
async def put_free_board(id: int, data: FreeBoardSave, db: Session = Depends(get_db)):
    try:
        target_id = update(db=db, id=id, data=data)
    except FreeBoardNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 게시글이 없습니다."
        )
    return {"message": f"{target_id}번이 수정되었습니다."}


# 하나만 삭제 : DELETE http://localhost:8000/dict/free-boards/1
@free_board_router.delete("/{id}", response_model=dict)
async def delete_free_board(id: int, db: Session = Depends(get_db)):
    try:
        target_id = delete(db=db, id=id)
    except FreeBoardNotFoundException:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="찾는 게시글이 없습니다."
        )
    return {"message": f"{target_id}번이 삭제되었습니다."}
