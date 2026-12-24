from typing import Literal

from pydantic import BaseModel, ConfigDict

MetadataResource = Literal["forbidden", "word", "term"]


class MetadataPermissionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    resources: list[MetadataResource]


class MetadataPermissionResponse(BaseModel):
    user_id: int
    resources: list[MetadataResource]
    available: bool = True
    message: str = ""
