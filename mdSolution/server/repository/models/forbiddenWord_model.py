from repository.database import Base
from sqlalchemy import Identity, DateTime, String, ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import mapped_column, Mapped, relationship
from datetime import datetime


# 금지어 사전- 서버와 DB 사이의 규칙
class ForbiddenWord(Base):
    __tablename__ = "TB_FORBIDDEN_WORD"

    id: Mapped[int] = mapped_column(Identity(start=1, increment=1), primary_key=True)
    logical_nm: Mapped[str] = mapped_column(String(100), nullable=False)
    physical_nm: Mapped[str] = mapped_column(String(2000), nullable=False)
    data_type: Mapped[str] = mapped_column(String(100), nullable=True)
    data_size: Mapped[int] = mapped_column(Integer, nullable=True, server_default="0")
    domain_yn: Mapped[str] = mapped_column(String(1), nullable=True)
    des: Mapped[str] = mapped_column(String(2000), nullable=False)
    create_dt: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    update_dt: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)
