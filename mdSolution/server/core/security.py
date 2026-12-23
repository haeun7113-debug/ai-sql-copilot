from datetime import UTC, datetime
from hashlib import sha256
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from repository.database import get_db
from repository.models.member import User, UserSession
from schemas.member import Role

ROLES = ("M", "D", "C")
bearer = HTTPBearer(auto_error=False)
DbSession = Annotated[Session, Depends(get_db)]
BearerCredentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


def utc_now() -> datetime:
    # EXPIRES_AT is an Oracle TIMESTAMP without a time zone.
    return datetime.now(UTC).replace(tzinfo=None)


def token_hash(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def unauthorized(detail: str = "로그인이 필요합니다.") -> HTTPException:
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def validate_role(db: Session, auth: str | None) -> None:
    if auth not in ROLES:
        raise HTTPException(403, "유효한 회원 권한이 없습니다.")
    if auth == "M":
        masters = db.scalar(
            select(func.count()).select_from(User).where(User.auth == "M")
        )
        if masters != 1:
            raise HTTPException(403, "마스터 계정 구성을 확인해 주세요.")


def get_credential_hash(credentials: BearerCredentials) -> str:
    if credentials is None or not 1 <= len(credentials.credentials) <= 128:
        raise unauthorized()
    return token_hash(credentials.credentials)


def get_current_user(
    db: DbSession, credential_hash: Annotated[str, Depends(get_credential_hash)]
) -> User:
    # Read role and session from one snapshot so a revoked token cannot
    # acquire the newly assigned role during a concurrent role change.
    user = db.scalar(
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(
            UserSession.token_hash == credential_hash,
            UserSession.expires_at > utc_now(),
        )
    )
    if user is None:
        raise unauthorized(
            "세션이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요."
        )
    validate_role(db, user.auth)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: Role):
    def check_role(user: CurrentUser) -> User:
        if user.auth not in roles:
            raise HTTPException(403, "접근 권한이 없습니다.")
        return user

    return check_role


require_master = require_roles("M")
require_developer = require_roles("M", "D")
