from sqlalchemy.orm import Session
from sqlalchemy import select, update as sql_update, func
from repository.models.notice import Notice
from schemas.notice import NoticeCreate, NoticeUpdate
from exceptions.notice import NoticeNotFoundException
import math

# CRUD
# 목록 조회 : GET + /notices
# 상세 조회 : GET + /notices/{id}
# 이전/다음 : GET + /notices/{id}/adjacent
# 등록 : POST + /notices
# 수정 : PUT + /notices/{id}
# 삭제 : DELETE + /notices/{id}


# page, size 이용하는 전체조회 + 검색 (criteria : t = 제목, c = 내용)
def select_all(db: Session, page: int, size: int, criteria: str, keyword: str):
    query = db.query(Notice)

    if keyword:
        if criteria == "c":  # 내용
            query = query.filter(Notice.content.contains(keyword))
        else:  # 제목 (기본값)
            query = query.filter(Notice.title.contains(keyword))

    total = query.count()
    offset = (page - 1) * size
    notices = query.order_by(Notice.id.desc()).offset(offset).limit(size).all()
    total_pages = math.ceil(total / size)

    return {
        "items": notices,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "criteria": criteria,
        "keyword": keyword,
    }


def select_one(db: Session, id: int):
    target_notice = db.get(Notice, id)

    if target_notice is None:
        raise NoticeNotFoundException

    return target_notice


# 조회수 +1 (조회할 때마다)
# updated_dt 는 그대로 두는 UPDATE 문 → 조회만으로는 "수정됨" 이 되지 않게
def update_views(db: Session, notice: Notice):
    db.execute(
        sql_update(Notice)
        .where(Notice.id == notice.id)
        .values(views=func.coalesce(Notice.views, 0) + 1)
    )
    db.commit()
    db.refresh(notice)


# 이전글(더 최신 글 = id가 더 큰 글 중 가장 가까운 것) / 다음글(더 오래된 글)
def select_adjacent(db: Session, id: int):
    select_one(db=db, id=id)  # 없는 글이면 404

    prev_notice = db.scalar(
        select(Notice).where(Notice.id > id).order_by(Notice.id.asc()).limit(1)
    )
    next_notice = db.scalar(
        select(Notice).where(Notice.id < id).order_by(Notice.id.desc()).limit(1)
    )

    return {"prev": prev_notice, "next": next_notice}


def create(db: Session, data: NoticeCreate):
    notice = Notice(title=data.title, content=data.content)
    db.add(notice)
    db.commit()
    db.refresh(notice)
    return notice


def update(db: Session, id: int, data: NoticeUpdate):
    target_notice = select_one(db=db, id=id)

    # title만 수정 / content만 수정 / 둘 다 수정
    if data.title is not None:
        target_notice.title = data.title

    if data.content is not None:
        target_notice.content = data.content

    # 수정 시간 최신화 → 상세 화면에 "(수정됨 · 수정 시간)" 으로 표시
    target_notice.updated_dt = func.now()

    db.commit()
    return id


def delete(db: Session, id: int):
    target_notice = select_one(db=db, id=id)

    db.delete(target_notice)
    db.commit()
    return id
