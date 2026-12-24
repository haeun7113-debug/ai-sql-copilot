from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from repository.models.member import User
from repository.models.metadata_grant import MetadataGrant
from repository.models.metadata_owner import MetadataOwner

STORAGE_MESSAGE = "사전 권한 테이블이 준비되지 않았습니다. 관리자에게 DB 설정을 요청해 주세요."


def missing_permission_table(exc: DBAPIError) -> bool:
    error = exc.orig.args[0] if exc.orig.args else None
    # Only a missing table is handled here. Connection and other SQL errors propagate.
    if getattr(error, "code", None) == 942:
        return True
    message = str(exc.orig).lower()
    return "no such table:" in message and any(
        name in message for name in ("tb_metadata_owner", "tb_metadata_grant")
    )


def granted_resources(db: Session, user: User) -> set[str]:
    if user.auth != "D":
        return set()
    try:
        return set(db.scalars(select(MetadataGrant.resource_type).where(
            MetadataGrant.user_id == user.id
        )).all())
    except DBAPIError as exc:
        if not missing_permission_table(exc):
            raise
        return set()


def get_permissions(db: Session, user_id: int):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "회원을 찾을 수 없습니다.")
    try:
        db.scalar(select(MetadataOwner.resource_id).limit(1))
        resources = db.scalars(select(MetadataGrant.resource_type).where(
            MetadataGrant.user_id == user_id
        )).all()
    except DBAPIError as exc:
        if not missing_permission_table(exc):
            raise
        return {"user_id": user_id, "resources": [], "available": False, "message": STORAGE_MESSAGE}
    return {"user_id": user_id, "resources": sorted(resources) if user.auth == "D" else []}


def set_permissions(db: Session, user_id: int, resources: list[str], administrator: User):
    if administrator.auth != "M":
        raise HTTPException(403, "관리자만 권한을 변경할 수 있습니다.")
    user = db.get(User, user_id, with_for_update=True, populate_existing=True)
    if user is None:
        raise HTTPException(404, "회원을 찾을 수 없습니다.")
    if user.auth != "D":
        raise HTTPException(409, "다른 사람의 자료 변경 권한은 개발자에게만 부여할 수 있습니다.")
    try:
        db.scalar(select(MetadataOwner.resource_id).limit(1))
        db.execute(delete(MetadataGrant).where(MetadataGrant.user_id == user_id))
        for resource_type in sorted(set(resources)):
            db.add(MetadataGrant(user_id=user_id, resource_type=resource_type, granted_by=administrator.id))
        db.commit()
    except DBAPIError as exc:
        db.rollback()
        if missing_permission_table(exc):
            raise HTTPException(503, STORAGE_MESSAGE) from exc
        raise
    return {"user_id": user_id, "resources": sorted(set(resources))}


def clear_permissions(db: Session, user_id: int) -> None:
    # Role changes must also work before this optional table is deployed.
    try:
        db.execute(delete(MetadataGrant).where(MetadataGrant.user_id == user_id))
    except DBAPIError as exc:
        if not missing_permission_table(exc):
            raise
