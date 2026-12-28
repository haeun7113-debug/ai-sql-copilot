from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from repository.models.metadata_grant import MetadataGrant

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


# Only cleanup of legacy grants remains; grants no longer authorize access.
def clear_permissions(db: Session, user_id: int) -> None:
    # Role changes must also work before this optional table is deployed.
    try:
        db.execute(delete(MetadataGrant).where(MetadataGrant.user_id == user_id))
    except DBAPIError as exc:
        if not missing_permission_table(exc):
            raise
