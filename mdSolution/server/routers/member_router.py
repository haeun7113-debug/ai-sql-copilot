from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from sqlalchemy import delete

from core.security import CurrentUser, DbSession, get_credential_hash, require_master
from repository.models.member import UserSession
from schemas.member import (
    LoginRequest, LoginResponse, MemberListResponse, MemberResponse, PasswordConfirmation,
    ProfileUpdateRequest, Role, RoleChange, SignupRequest,
)
from services import member


class AuthRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request: Request):
            try:
                return await handler(request)
            except RequestValidationError as exc:
                errors = [{"loc": error["loc"], "msg": error["msg"]} for error in exc.errors()]
                return JSONResponse(status_code=422, content={"detail": errors})

        return handle


auth_router = APIRouter(prefix="/auth", tags=["Auth"], route_class=AuthRoute)
admin_users_router = APIRouter(
    prefix="/admin/users", tags=["Admin Users"], dependencies=[Depends(require_master)]
)


@auth_router.post("/signup", status_code=201, response_model=MemberResponse)
def signup(data: SignupRequest, db: DbSession):
    return member.signup(db, data)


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
def update_me(data: ProfileUpdateRequest, user: CurrentUser, db: DbSession, response: Response):
    member.require_current_password(user, data.password.get_secret_value())
    user.email = data.email
    user.phone = data.phone
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return user


@auth_router.post("/logout", status_code=204)
def logout(db: DbSession, credential_hash: Annotated[str, Depends(get_credential_hash)]):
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
def update_role(id: Annotated[int, Path(ge=1, le=9_999_999_999)], data: RoleChange, db: DbSession):
    return member.change_role(db, id, data.auth)
