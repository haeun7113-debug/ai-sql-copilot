from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.oracle import NUMBER
from sqlalchemy.orm import Mapped, mapped_column

from repository.database import Base
from repository.models.member import MEMBER_SCHEMA


class MetadataOwner(Base):
    __tablename__ = "TB_METADATA_OWNER"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    resource_type: Mapped[str] = mapped_column("RESOURCE_TYPE", String(20), primary_key=True)
    resource_id: Mapped[int] = mapped_column("RESOURCE_ID", NUMBER(10, 0), primary_key=True, autoincrement=False)
    user_id: Mapped[int] = mapped_column("USER_ID", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID"), nullable=False)
