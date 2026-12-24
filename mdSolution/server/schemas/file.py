from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

FileKind = Literal["table", "text", "image"]
Cell = str | int | float | bool | None


class FileInfo(BaseModel):
    id: UUID
    name: str
    size: int
    extension: str
    mime_type: str
    kind: FileKind
    uploaded_at: datetime
    expires_at: datetime
    sheets: list[str] = Field(default_factory=list)


class FileColumn(BaseModel):
    name: str
    dtype: str


class FilePreview(BaseModel):
    kind: FileKind
    sheet: str | None = None
    columns: list[FileColumn] = Field(default_factory=list)
    rows: list[list[Cell]] = Field(default_factory=list)
    text: str | None = None
    truncated: bool = False


class NumericStatistics(BaseModel):
    sum: int | float | None
    mean: float | None
    min: int | float | None
    max: int | float | None


class FileStatistics(BaseModel):
    sheet: str | None = None
    row_count: int
    column_count: int
    missing_count: int
    missing_by_column: dict[str, int]
    duplicate_count: int
    numeric: dict[str, NumericStatistics]
