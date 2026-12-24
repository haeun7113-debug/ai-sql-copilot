from datetime import timedelta
from secrets import token_urlsafe

from fastapi import HTTPException
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError
from sqlalchemy import delete, func, or_, select, text
from sqlalchemy.orm import Session

from core.security import token_hash, unauthorized, utc_now, validate_role
from repository.models.member import User, UserSession
from services.metadata_grants import clear_permissions
from schemas.member import (
    AssignableRole,
    LoginRequest,
    LoginResponse,
    SignupRequest,
)

password_hash = PasswordHash.recommended()
dummy_password_hash = password_hash.hash(token_urlsafe())
SESSION_DURATION = timedelta(hours=8)


def signup(db: Session, data: SignupRequest) -> User:
    hashed = password_hash.hash(data.password.get_secret_value())
    # No sequence or USER_ID unique constraint exists. Serialize registration
    # before checking USER_ID and assigning the next numeric key.
    db.execute(text("LOCK TABLE SOLDESK_AI.TB_USER IN SHARE ROW EXCLUSIVE MODE"))
    if (
        db.scalar(select(User.id).where(User.user_id == data.user_id).limit(1))
        is not None
    ):
        raise HTTPException(409, "이미 사용 중인 아이디입니다.")

    next_id = int(db.scalar(select(func.coalesce(func.max(User.id), 0)))) + 1
    if next_id > 9_999_999_999:
        raise HTTPException(503, "회원 번호를 발급할 수 없습니다.")
    user = User(
        id=next_id,
        user_id=data.user_id,
        user_pw=hashed,
        user_nm=data.user_nm,
        email=data.email,
        phone=data.phone,
        auth="C",
    )
    db.add(user)
    db.commit()
    return user


def login(db: Session, data: LoginRequest) -> LoginResponse:
    users = db.scalars(select(User).where(User.user_id == data.user_id).limit(2)).all()
    user = users[0] if len(users) == 1 else None
    stored_hash = user.user_pw if user else dummy_password_hash
    if (
        not verify_password(data.password.get_secret_value(), stored_hash)
        or user is None
    ):
        raise unauthorized("아이디 또는 비밀번호를 확인해 주세요.")

    # Use the same row lock as a role change before issuing a session.
    user = db.get(User, user.id, with_for_update=True, populate_existing=True)
    if user is None or user.user_pw != stored_hash:
        raise unauthorized("아이디 또는 비밀번호를 확인해 주세요.")
    validate_role(db, user.auth)
    token = token_urlsafe(32)
    db.add(
        UserSession(
            token_hash=token_hash(token),
            user_id=user.id,
            expires_at=utc_now() + SESSION_DURATION,
        )
    )
    db.commit()
    return LoginResponse(
        access_token=token, expires_in=int(SESSION_DURATION.total_seconds())
    )


def verify_password(raw_password: str, stored_hash: str) -> bool:
    try:
        return password_hash.verify(raw_password, stored_hash)
    except (UnknownHashError, ValueError):
        password_hash.verify(raw_password, dummy_password_hash)
        return False


def require_current_password(user: User, raw_password: str) -> None:
    if not verify_password(raw_password, user.user_pw):
        raise HTTPException(403, "현재 비밀번호가 일치하지 않습니다.")


def list_members(db: Session, keyword: str, role: str | None, page: int, size: int):
    counts = {"M": 0, "D": 0, "C": 0}
    for auth, count in db.execute(select(User.auth, func.count()).group_by(User.auth)):
        if auth in counts:
            counts[auth] = count

    filters = []
    if keyword:
        filters.append(
            or_(
                User.user_id.icontains(keyword, autoescape=True),
                User.user_nm.icontains(keyword, autoescape=True),
            )
        )
    if role:
        filters.append(User.auth == role)
    total = db.scalar(select(func.count()).select_from(User).where(*filters))
    items = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id)
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return {"items": items, "total": total, "counts": counts}


def change_role(
    db: Session,
    user_id: int,
    role: AssignableRole,
) -> User:

    user = db.get(
        User,
        user_id,
        with_for_update=True,
        populate_existing=True,
    )

    if user is None:
        raise HTTPException(404, "회원을 찾을 수 없습니다.")

    if user.auth not in ("C", "D"):
        raise HTTPException(
            403,
            "일반 사용자와 개발자 권한만 변경할 수 있습니다.",
        )

    if user.auth != role:
        clear_permissions(db, user.id)
        user.auth = role

        # 기존 로그인 세션 삭제
        db.execute(delete(UserSession).where(UserSession.user_id == user.id))

        db.commit()

    return user
