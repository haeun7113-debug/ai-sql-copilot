import re
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    field_validator,
    model_validator,
)

Role = Literal["M", "D", "C"]
AssignableRole = Literal["C", "D"]


def validate_length(value: str, length: int) -> str:
    # The existing Oracle VARCHAR2 columns use byte length semantics.
    if not value or len(value.encode("utf-8")) > length:
        raise ValueError("입력값의 길이를 확인해 주세요.")
    return value


class PasswordConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: SecretStr = Field(min_length=1, max_length=1024)


class LoginRequest(PasswordConfirmation):
    user_id: str = Field(max_length=50)

    @field_validator("user_id")
    @classmethod
    def normalize_id(cls, value: str) -> str:
        return validate_length(value.strip(), 50)


class MemberContact(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("email", "phone", mode="before")
    @classmethod
    def normalize_optional(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("email")
    @classmethod
    def check_email_length(cls, value: str | None) -> str | None:
        return validate_length(value, 200) if value is not None else None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value is not None and (
            not re.fullmatch(r"\+?[0-9]+(?:[ -][0-9]+)*", value)
            or not 7 <= sum(char.isdigit() for char in value) <= 15
        ):
            raise ValueError("전화번호 형식을 확인해 주세요.")
        return value


class SignupRequest(LoginRequest, MemberContact):
    user_nm: str = Field(max_length=100)
    password: SecretStr = Field(min_length=10, max_length=1024)
    password_confirmation: SecretStr = Field(min_length=10, max_length=1024)

    @field_validator("user_nm")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        return validate_length(value.strip(), 100)

    @model_validator(mode="after")
    def match_passwords(self) -> Self:
        if self.password != self.password_confirmation:
            raise ValueError("비밀번호 확인이 일치하지 않습니다.")
        return self


class PhoneUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("phone", mode="before")
    @classmethod
    def normalize_phone(cls, value: object) -> object:
        return MemberContact.normalize_optional(value)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        return MemberContact.validate_phone(value)


class PasswordChangeRequest(PasswordConfirmation):
    new_password: SecretStr = Field(min_length=10, max_length=1024)
    new_password_confirmation: SecretStr = Field(min_length=10, max_length=1024)

    @model_validator(mode="after")
    def match_new_passwords(self) -> Self:
        if self.new_password != self.new_password_confirmation:
            raise ValueError("새 비밀번호 확인이 일치하지 않습니다.")
        return self


class EmailCodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr = Field(max_length=200)


class EmailChangeRequest(EmailCodeRequest):
    code: str = Field(pattern=r"^[0-9]{6}$")


class MemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: str
    user_nm: str
    email: str | None
    phone: str | None
    auth: str | None


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class RoleChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    auth: AssignableRole


class MemberListResponse(BaseModel):
    items: list[MemberResponse]
    total: int
    counts: dict[Role, int]
