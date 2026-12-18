from sqlalchemy.orm import Session
from sqlalchemy import update as sql_update, func
from repository.models.free_board import FreeBoard
from schemas.free_board import FreeBoardSave
from exceptions.free_board import FreeBoardNotFoundException
import math

# CRUD
# 목록 조회 : GET + /dict/free-boards
# 상세 조회 : GET + /dict/free-boards/{id}
# 등록 : POST + /dict/free-boards
# 수정 : PUT + /dict/free-boards/{id}
# 삭제 : DELETE + /dict/free-boards/{id}


# page, size 이용하는 전체조회 + 검색 + 정렬
# criteria : t = 제목, c = 내용, w = 작성자, tc(기본값) = 제목 + 내용
# sort : latest(기본값) = 최신순, views = 조회순(조회수 많은 글부터)
def select_all(
    db: Session, page: int, size: int, criteria: str, keyword: str, sort: str = "latest"
):
    query = db.query(FreeBoard)

    # autoescape=True : 검색어의 % _ 를 SQL 특수 기호가 아닌 일반 글자로 검색
    # (없으면 "%" 만 검색해도 모든 글이 나옴)
    if keyword:
        if criteria == "t":
            query = query.filter(FreeBoard.title.contains(keyword, autoescape=True))
        elif criteria == "c":
            query = query.filter(FreeBoard.content.contains(keyword, autoescape=True))
        elif criteria == "w":
            query = query.filter(FreeBoard.writer.contains(keyword, autoescape=True))
        else:
            query = query.filter(
                FreeBoard.title.contains(keyword, autoescape=True)
                | FreeBoard.content.contains(keyword, autoescape=True)
            )

    total = query.count()
    offset = (page - 1) * size
    # id 는 작성할 때마다 1씩 커짐 → id 순서 = 작성 순서
    if sort == "views":
        # 조회수가 같으면 최신 글이 위로 (id 를 두 번째 기준으로 → 페이지가 바뀌어도 순서 고정)
        order = [func.coalesce(FreeBoard.views, 0).desc(), FreeBoard.id.desc()]
    else:
        order = [FreeBoard.id.desc()]
    boards = query.order_by(*order).offset(offset).limit(size).all()
    total_pages = math.ceil(total / size)

    return {
        "items": boards,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
    }


def select_one(db: Session, id: int):
    target_board = db.get(FreeBoard, id)

    if target_board is None:
        raise FreeBoardNotFoundException

    return target_board


# 조회수 +1 (조회할 때마다)
# updated_dt 는 그대로 두는 UPDATE 문 → 조회만으로는 "수정됨" 이 되지 않게
def update_views(db: Session, board: FreeBoard):
    db.execute(
        sql_update(FreeBoard)
        .where(FreeBoard.id == board.id)
        .values(views=func.coalesce(FreeBoard.views, 0) + 1)
    )
    db.commit()
    db.refresh(board)


def create(db: Session, data: FreeBoardSave):
    board = FreeBoard(title=data.title, content=data.content, writer=data.writer)
    db.add(board)
    db.commit()
    db.refresh(board)
    return board


def update(db: Session, id: int, data: FreeBoardSave):
    target_board = select_one(db=db, id=id)

    target_board.title = data.title
    target_board.content = data.content
    target_board.writer = data.writer
    # 수정 시간 최신화 → 화면에 "(수정됨)" 표시
    target_board.updated_dt = func.now()

    db.commit()
    return id


def delete(db: Session, id: int):
    target_board = select_one(db=db, id=id)

    db.delete(target_board)
    db.commit()
    return id
