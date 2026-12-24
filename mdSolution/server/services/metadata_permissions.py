from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from repository.models.member import User
from repository.models.metadata_owner import MetadataOwner
from services.metadata_grants import granted_resources, missing_permission_table, STORAGE_MESSAGE


def record_owner(db: Session, resource_type: str, resource_id: int, user: User) -> None:
    # The caller commits the resource and its ownership in the same transaction.
    db.add(MetadataOwner(resource_type=resource_type, resource_id=resource_id, user_id=user.id))
    try:
        db.flush()
    except DBAPIError as exc:
        if missing_permission_table(exc):
            raise HTTPException(503, STORAGE_MESSAGE) from exc
        raise


def editable_ids(db: Session, resource_type: str, ids: list[int], user: User, *, strict: bool = False) -> set[int]:
    if user.auth == "M":
        return set(ids)
    if user.auth != "D" or not ids:
        return set()
    if resource_type in granted_resources(db, user):
        return set(ids)
    try:
        return set(db.scalars(select(MetadataOwner.resource_id).where(
            MetadataOwner.resource_type == resource_type,
            MetadataOwner.resource_id.in_(ids),
            MetadataOwner.user_id == user.id,
        )).all())
    except DBAPIError as exc:
        if not missing_permission_table(exc):
            raise
        if strict:
            raise HTTPException(503, STORAGE_MESSAGE) from exc
        # A pending migration must not hide the dictionary or grant write access.
        return set()


def annotate_permissions(db: Session, resource_type: str, items: list, user: User):
    allowed = editable_ids(db, resource_type, [item.id for item in items], user)
    for item in items:
        item.can_edit = item.id in allowed
    return items


def require_owner(db: Session, resource_type: str, resource_id: int, user: User) -> None:
    if resource_id not in editable_ids(db, resource_type, [resource_id], user, strict=True):
        raise HTTPException(403, "본인 자료만 변경할 수 있습니다. 다른 사람의 자료는 관리자의 별도 권한이 필요합니다.")


def remove_owner(db: Session, resource_type: str, resource_id: int) -> None:
    try:
        owner = db.get(MetadataOwner, (resource_type, resource_id))
    except DBAPIError as exc:
        if missing_permission_table(exc):
            raise HTTPException(503, STORAGE_MESSAGE) from exc
        raise
    if owner is not None:
        db.delete(owner)
