from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from sqlalchemy import delete, select

from core.security import CurrentUser, DbSession, get_credential_hash, require_master
from repository.models.member import User, UserSession
from services.email_verification import change_email, issue_code
from schemas.member import (
    LoginRequest,
    LoginResponse,
    MemberListResponse,
    MemberResponse,
    PasswordConfirmation,
    EmailChangeRequest,
    EmailCodeRequest,
    PasswordChangeRequest,
    PhoneUpdateRequest,
    Role,
    RoleChange,
    SignupRequest,
)
from services import member
from schemas.metadata_permission import MetadataPermissionResponse, MetadataPermissionUpdate
from services.metadata_grants import get_permissions, set_permissions


class AuthRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request: Request):
            try:
                return await handler(request)
            except RequestValidationError as exc:
                errors = [
                    {"loc": error["loc"], "msg": error["msg"]} for error in exc.errors()
                ]
                return JSONResponse(status_code=422, content={"detail": errors})

        return handle


auth_router = APIRouter(prefix="/auth", tags=["Auth"], route_class=AuthRoute)
admin_users_router = APIRouter(
    prefix="/admin/users", tags=["Admin Users"], dependencies=[Depends(require_master)]
)


@auth_router.post("/signup", status_code=201, response_model=MemberResponse)
def signup(data: SignupRequest, db: DbSession):
    return member.signup(db, data)


@auth_router.get("/check-id")
def check_id(
    user_id: Annotated[str, Query(min_length=1, max_length=50)], db: DbSession
):
    normalized = user_id.strip()
    if not normalized or len(normalized.encode("utf-8")) > 50:
        return {"available": False}
    existing = db.scalar(select(User.id).where(User.user_id == normalized).limit(1))
    return {"available": existing is None}


@auth_router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest, db: DbSession, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return member.login(db, data)


@auth_router.get("/me", response_model=MemberResponse)
def me(user: CurrentUser, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return user


@auth_router.post("/me/verify-password", status_code=204)
def verify_profile_password(data: PasswordConfirmation, user: CurrentUser):
    member.require_current_password(user, data.password.get_secret_value())


@auth_router.put("/me", response_model=MemberResponse)
def update_me(
    data: PhoneUpdateRequest, user: CurrentUser, db: DbSession, response: Response
):
    user.phone = data.phone
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return user


@auth_router.post("/me/password", status_code=204)
def change_password(data: PasswordChangeRequest, user: CurrentUser, db: DbSession):
    locked_user = db.get(
        type(user), user.id, with_for_update=True, populate_existing=True
    )
    member.require_current_password(locked_user, data.password.get_secret_value())
    locked_user.user_pw = member.password_hash.hash(
        data.new_password.get_secret_value()
    )
    db.commit()


@auth_router.post("/me/email/send-code", status_code=204)
def send_email_code(data: EmailCodeRequest, user: CurrentUser, db: DbSession):
    issue_code(db, user, str(data.email))


@auth_router.post("/me/email/change", response_model=MemberResponse)
def update_email(
    data: EmailChangeRequest, user: CurrentUser, db: DbSession, response: Response
):
    updated = change_email(db, user, str(data.email), data.code)
    response.headers["Cache-Control"] = "no-store"
    return updated


@auth_router.post("/logout", status_code=204)
def logout(
    db: DbSession, credential_hash: Annotated[str, Depends(get_credential_hash)]
):
    db.execute(delete(UserSession).where(UserSession.token_hash == credential_hash))
    db.commit()


@admin_users_router.get("", response_model=MemberListResponse)
def get_members(
    db: DbSession,
    keyword: Annotated[str, Query(max_length=100)] = "",
    role: Role | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return member.list_members(db, keyword.strip(), role, page, size)


@admin_users_router.patch("/{id}/role", response_model=MemberResponse)
def update_role(
    id: Annotated[int, Path(ge=1, le=9_999_999_999)], data: RoleChange, db: DbSession
):
    return member.change_role(db, id, data.auth)


@admin_users_router.get("/{id}/metadata-permissions", response_model=MetadataPermissionResponse)
def get_metadata_permissions(id: Annotated[int, Path(ge=1, le=9_999_999_999)], db: DbSession):
    return get_permissions(db, id)


@admin_users_router.put("/{id}/metadata-permissions", response_model=MetadataPermissionResponse)
def update_metadata_permissions(
    id: Annotated[int, Path(ge=1, le=9_999_999_999)], data: MetadataPermissionUpdate,
    db: DbSession, administrator: Annotated[User, Depends(require_master)],
):
    return set_permissions(db, id, data.resources, administrator)
