from repository.database import Base
from sqlalchemy import Identity, DateTime, String, ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import mapped_column, Mapped, relationship
from datetime import datetime


# DB 스키마 정보 수집
class SchemaInfo(Base):
    __tablename__ = "TB_SCHEMA_INFO"

    id: Mapped[str] = mapped_column("ID", String(200), primary_key=True)
    table_nm: Mapped[str] = mapped_column(String(100), nullable=True)
    table_comment: Mapped[str] = mapped_column(String(2000), nullable=False)
    column_seq: Mapped[int] = mapped_column(Integer, nullable=False)
    column_nm: Mapped[str] = mapped_column(String(100), nullable=False)
    column_comment: Mapped[str] = mapped_column(String(2000), nullable=False)
    data_type: Mapped[str] = mapped_column(String(100), nullable=True)
    data_length: Mapped[int] = mapped_column(Integer, nullable=True, server_default="0")
    null_yn: Mapped[str] = mapped_column(String(1), nullable=False)
    pk_yn: Mapped[str] = mapped_column(String(1), nullable=False)
    create_dt: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    update_dt: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)


