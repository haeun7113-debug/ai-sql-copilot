from sqlalchemy.orm import Session, selectinload
from fastapi import HTTPException
from sqlalchemy import select, func
from repository.models.forbiddenWord_model import ForbiddenWord

from schemas.forbiddenWord import ForbiddenWordUpSert
from exceptions.forbiddenWord_exception import ForbiddenWordNotFoundException
from repository.models.member import User
from services.metadata_permissions import record_owner, require_owner
from services.dictionary_search import normalized_column, normalize
 
import math

# page, size 이용하는 전체조회 + 검색
def select_all(db: Session, page: int, size: int, criteria: str, keyword: str):


    query = db.query(ForbiddenWord)  # 쿼리 정의 (데이터베이스의 ForbiddenWord 테이블을 조회할것임)

    if keyword:
        normalized_keyword = normalize(keyword) or keyword
        if criteria == "":  # 논리명 + 물리명
            query = query.filter(
                normalized_column(ForbiddenWord.physical_nm).contains(normalized_keyword, autoescape=True) | normalized_column(ForbiddenWord.logical_nm).contains(normalized_keyword, autoescape=True)
            )
        elif criteria == "t":  # 논리명
            query = query.filter(normalized_column(ForbiddenWord.logical_nm).contains(normalized_keyword, autoescape=True))
        elif criteria == "w":  # 물리명
            query = query.filter(normalized_column(ForbiddenWord.physical_nm).contains(normalized_keyword, autoescape=True))

    # 전체 개수
    total = query.count()
    offset = (page - 1) * size
    # select * from boards order by id desc limit 20
    words = query.order_by(ForbiddenWord.id.desc()).offset(offset).limit(size).all()
    total_pages = math.ceil(total / size)

    return {
        "items": words,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "criteria": criteria,
        "keyword": keyword,
    }

# 금지어 등록
def create(db: Session, data: ForbiddenWordUpSert, user: User):
    if user.auth != "M":
        raise HTTPException(403, "금칙어 등록은 마스터만 가능합니다.")
    max_id = db.query(
        func.coalesce(func.max(ForbiddenWord.id), 0)
    ).scalar()

    next_id = max_id + 1

    # 스키마 => 테이블 연결 모델
    forbiddenWord = ForbiddenWord(
        id          = next_id,
        logical_nm  = data.logical_nm,
        physical_nm = data.physical_nm,
        des         = data.des
    )

    db.add(forbiddenWord)
    try:
        db.flush()
        record_owner(db, "forbidden", forbiddenWord.id, user)
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(forbiddenWord)
    return forbiddenWord

# 금지어 수정
def update(db: Session, id: int, data: ForbiddenWordUpSert, user: User):
    if user.auth != "M":
        raise HTTPException(403, "금칙어 수정은 마스터만 가능합니다.")

    # 수정할 대상 찾기
    target_forbiddenWord = db.get(ForbiddenWord, id)

    # 먼저 존재 확인 -> 404
    if target_forbiddenWord is None:
        raise ForbiddenWordNotFoundException

    require_owner(db, "forbidden", id, user)

    # title만 수정 / contents만 수정 / title, contents 둘다 수정
    if data.logical_nm is not None:
        target_forbiddenWord.logical_nm = data.logical_nm
    if data.physical_nm is not None:
        target_forbiddenWord.physical_nm = data.physical_nm
    if data.des is not None:
        target_forbiddenWord.des = data.des

    db.commit()
    return id


# id와 일치하는 board 하나 조회 -> 댓글 없는 경우
def select_one(db: Session, id: int):
    target_forbiddenWord = db.get(ForbiddenWord, id) 

    if target_forbiddenWord is None:
        raise ForbiddenWordNotFoundException

    return target_forbiddenWord


# # 댓글 있는 경우 board 하나 조회 + 조회수 하나씩 증가
# def select_one(db: Session, id: int):
#     stmt = (
#         select(Board)
#         .options(
#             selectinload(Board.user),  # 게시글 작성자 정보 가져오기
#             selectinload(Board.comments).selectinload(
#                 Comment.user
#             ),  # 댓글 + 댓글 작성자
#         )
#         .where(Board.id == id)
#     )

#     target_board = db.scalar(stmt)

#     if target_board is None:
#         raise BoardNotFoundException

#     return target_board


# # 최신 게시글 4개만 뽑기
# def recentPosts(db: Session):
#     return db.query(Board).order_by(Board.id.desc()).limit(4).all()





# # 삭제
# def delete(db: Session, id: int, user_id: int):
#     target_board = db.get(Board, id)

#     if target_board is None:
#         raise BoardNotFoundException

#     if target_board.user_id != user_id:
#         raise BoardPermissionException

#     db.delete(target_board)
#     db.commit()
#     return id
