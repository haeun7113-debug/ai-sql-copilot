from repository.database import Base
from sqlalchemy import String, TIMESTAMP, Numeric, text
from sqlalchemy.orm import mapped_column, Mapped
from sqlalchemy.sql import func
from datetime import datetime


class Term(Base):
    __tablename__ = "tb_term"

    # ID 자동 번호 : 시퀀스(TB_TERM_SEQ) + 기본값(DEFAULT TB_TERM_SEQ.NEXTVAL), word.py 와 같은 방식
    id: Mapped[int] = mapped_column(
        primary_key=True,
        server_default=text("SOLDESK_AI.TB_TERM_SEQ.NEXTVAL"),
    )
    term_nm: Mapped[str] = mapped_column(String(200), nullable=False)
    # 물리명은 중복 불가 (DB 에 UQ_TB_TERM_TERM_PHY_NM 제약)
    term_phy_nm: Mapped[str] = mapped_column(String(200), nullable=False, unique=True)
    # 타입/사이즈는 마지막 단어(도메인 단어)를 따름. DATE, TIMESTAMP, CLOB 은 사이즈 없음
    data_type: Mapped[str] = mapped_column(String(300), nullable=False)
    data_size: Mapped[int | None] = mapped_column(
        Numeric(10, 0, asdecimal=False), nullable=True
    )
    term_desc: Mapped[str] = mapped_column(String(300), nullable=False)
    created_dt: Mapped[datetime] = mapped_column(
        TIMESTAMP, server_default=func.now(), nullable=False
    )
    updated_dt: Mapped[datetime] = mapped_column(
        TIMESTAMP, server_default=func.now(), onupdate=func.now(), nullable=False
    )
