from repository.database import Base
from sqlalchemy import (
    Identity,
    String,
    TIMESTAMP,
    CHAR,
    Numeric,
)
from sqlalchemy.orm import mapped_column, Mapped
from sqlalchemy.sql import func
from datetime import datetime


class Word(Base):
    __tablename__ = "tb_word"

    # ID 자동 번호 : 시퀀스(TB_WORD_SEQ, 31부터) + 기본값(DEFAULT TB_WORD_SEQ.NEXTVAL)
    # ID 빼고 INSERT 하면 DB가 다음 번호를 채움 (기존 컬럼은 IDENTITY 로 못 바꿔서 이 방식 사용)
    # Identity(...) 는 SQLAlchemy 가 ID 를 빼고 INSERT 하게 만드는 역할
    id: Mapped[int] = mapped_column(Identity(start=1, increment=1), primary_key=True)
    logical_nm: Mapped[str] = mapped_column(String(100), nullable=False)
    # 물리명은 중복 불가 (DB 에 UQ_TB_WORD_PHYSICAL_NM 제약)
    physical_nm: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    data_type: Mapped[str] = mapped_column(String(50), nullable=False)
    data_size: Mapped[int] = mapped_column(
        Numeric(10, 0, asdecimal=False), nullable=True
    )
    # DB 컬럼은 CHAR(1), Y/N 체크 제약은 DB 에 없음 => Y/N 검사는 schemas/word.py 의 Literal["Y", "N"] 이 담당
    domain_yn: Mapped[str] = mapped_column(CHAR(1), nullable=False)
    des: Mapped[str] = mapped_column(String(500), nullable=False)
    created_dt: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
    )
    updated_dt: Mapped[datetime] = mapped_column(
        TIMESTAMP, server_default=func.now(), onupdate=func.now()
    )

    # timestamp 형태의 컬럼. 현재시간 자동 채우기
