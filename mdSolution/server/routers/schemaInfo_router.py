from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from core.security import require_developer

from repository.database import get_db
from services.schemaInfo_service import (
    insert_schema_info,
    select_schema_compare_list,
    select_schema_count,
    select_erd_schema,
)
from schemas.erd import erdTableResponse

schemaInfo_router = APIRouter(
    tags=["SchemaInfo"],
)


@schemaInfo_router.post(
    "/collect",
    dependencies=[Depends(require_developer)],
)
def collect_schema_info(db: Session = Depends(get_db)):
    return insert_schema_info(db)


@schemaInfo_router.get("/list")
def schema_compare(
    db: Session = Depends(get_db),
    page: int = 1,
    size: int = 10,
    criteria: str = "",
    keyword: str = "",
):
    return select_schema_compare_list(
        db=db,
        page=page,
        size=size,
        criteria=criteria,
        keyword=keyword,
    )


@schemaInfo_router.get("/count")
def schema_count(db: Session = Depends(get_db)):
    return select_schema_count(db)


@schemaInfo_router.get("/erd", response_model=list[erdTableResponse])
def get_erd_schema(db: Session = Depends(get_db)):
    return select_erd_schema(db)
