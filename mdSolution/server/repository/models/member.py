from datetime import datetime

from sqlalchemy import ForeignKey, TIMESTAMP
from sqlalchemy.dialects.oracle import NUMBER, VARCHAR2
from sqlalchemy.orm import Mapped, mapped_column

from repository.database import Base

MEMBER_SCHEMA = "SOLDESK_AI"


class User(Base):
    __tablename__ = "TB_USER"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    id: Mapped[int] = mapped_column(
        "ID", NUMBER(10, 0), primary_key=True, autoincrement=False
    )
    user_id: Mapped[str] = mapped_column("USER_ID", VARCHAR2(50))
    user_pw: Mapped[str] = mapped_column("USER_PW", VARCHAR2(255))
    user_nm: Mapped[str] = mapped_column("USER_NM", VARCHAR2(100))
    email: Mapped[str | None] = mapped_column("EMAIL", VARCHAR2(200))
    phone: Mapped[str | None] = mapped_column("PHONE", VARCHAR2(20))
    auth: Mapped[str | None] = mapped_column("AUTH", VARCHAR2(30))


class UserSession(Base):
    __tablename__ = "TB_SESSION"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    token_hash: Mapped[str] = mapped_column(
        "TOKEN_HASH", VARCHAR2(64), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        "USER_ID", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID")
    )
    expires_at: Mapped[datetime] = mapped_column("EXPIRES_AT", TIMESTAMP)


class EmailVerification(Base):
    __tablename__ = "TB_EMAIL_VERIFICATION"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    user_id: Mapped[int] = mapped_column(
        "USER_ID", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID"), primary_key=True
    )
    email: Mapped[str] = mapped_column("EMAIL", VARCHAR2(200))
    code_hash: Mapped[str] = mapped_column("CODE_HASH", VARCHAR2(64))
    expires_at: Mapped[datetime] = mapped_column("EXPIRES_AT", TIMESTAMP)
    sent_at: Mapped[datetime] = mapped_column("SENT_AT", TIMESTAMP)
    attempts: Mapped[int] = mapped_column("ATTEMPTS", NUMBER(2, 0), default=0)


class BoardOwner(Base):
    __tablename__ = "TB_BOARD_OWNER"
    __table_args__ = {"schema": MEMBER_SCHEMA}

    board_id: Mapped[int] = mapped_column(
        "BOARD_ID", NUMBER(), primary_key=True, autoincrement=False
    )
    user_id: Mapped[int] = mapped_column(
        "USER_ID", ForeignKey(f"{MEMBER_SCHEMA}.TB_USER.ID")
    )
