from datetime import datetime

from sqlalchemy import ForeignKey, String, TIMESTAMP, func
from sqlalchemy.orm import Mapped, mapped_column

from repository.database import Base
from repository.models.member import MEMBER_SCHEMA


class MetadataGrant(Base):
    __tablename__ = "TB_METADATA_GRANT"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    user_id: Mapped[int] = mapped_column(
        "USER_ID", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID"), primary_key=True
    )
    resource_type: Mapped[str] = mapped_column("RESOURCE_TYPE", String(20), primary_key=True)
    granted_by: Mapped[int] = mapped_column(
        "GRANTED_BY", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID"), nullable=False
    )
    granted_at: Mapped[datetime] = mapped_column("GRANTED_AT", TIMESTAMP, server_default=func.now())
