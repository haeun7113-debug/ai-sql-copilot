from repository.database import Base
from sqlalchemy import TIMESTAMP, String
from sqlalchemy.orm import mapped_column, Mapped
from sqlalchemy.sql import func
from datetime import datetime


class CommonCode(Base):
    __tablename__="tb_common_code"

    # code_id 는 묶음 이름 (dType, nmType ...) => 묶음을 자유롭게 추가할 수 있도록 값 제한 없음
    code_id:Mapped[str] = mapped_column("CD_ID", String(20), nullable=False)
    code_nm:Mapped[str] = mapped_column(String(50), nullable=False)
    code_val:Mapped[str] = mapped_column(String(10), primary_key=True)
    code_desc:Mapped[str] = mapped_column(String(300), nullable=False)
    created_dt:Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now(), nullable=False)
    updated_dt:Mapped[datetime] = mapped_column(TIMESTAMP, server_default=func.now(), onupdate=func.now(), nullable=False)
