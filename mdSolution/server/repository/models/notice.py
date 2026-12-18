from repository.database import Base
from sqlalchemy import CLOB, Integer, Sequence, String, TIMESTAMP
from sqlalchemy.orm import mapped_column, Mapped
from sqlalchemy.sql import func
from datetime import datetime


# 공지사항 테이블 (이미 DB에 만들어져 있는 TB_NOTICE 에 연결만 함)
# id, title, content, views, created_dt, updated_dt
class Notice(Base):
    __tablename__ = "tb_notice"

    # ID 자동 번호 : TB_NOTICE.ID 에는 기본값/IDENTITY 가 없음
    # → DB에 있는 시퀀스(NOTICES_SEQ)로 INSERT 할 때 SQLAlchemy가 NOTICES_SEQ.NEXTVAL 을 넣어줌
    id: Mapped[int] = mapped_column(Sequence("notices_seq"), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(CLOB, nullable=False)
    views: Mapped[int] = mapped_column(Integer, server_default="0")
    created_dt: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
    # 수정 시간은 services/notice.py 의 update() 에서 직접 갱신
    # (onupdate 를 걸면 조회수만 올라가도 수정 시간이 바뀌어서 "수정됨" 으로 보임)
    updated_dt: Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now())
