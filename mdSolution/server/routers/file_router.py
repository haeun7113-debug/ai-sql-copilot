from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from threading import BoundedSemaphore
from typing import Annotated
from uuid import UUID

import anyio
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser
from starlette.requests import ClientDisconnect

from core.security import require_roles
from repository.models.member import User
from schemas.file import FileInfo, FilePreview, FileStatistics
from services.file_service import FileService, MAX_FILES, MAX_FILE_SIZE

MAX_REQUEST_SIZE = MAX_FILES * MAX_FILE_SIZE + 64 * 1024
upload_slots = BoundedSemaphore(2)
FileMember = Annotated[User, Depends(require_roles("M", "D", "C"))]
Storage = Annotated[FileService, Depends(FileService)]
Sheet = Annotated[str | None, Query(max_length=128)]
PRIVATE_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}


async def cleanup_loop():
    while True:
        await run_in_threadpool(FileService().cleanup)
        await anyio.sleep(600)


@asynccontextmanager
async def file_lifespan(_app: FastAPI):
    async with anyio.create_task_group() as tasks:
        tasks.start_soon(cleanup_loop)
        try:
            yield
        finally:
            tasks.cancel_scope.cancel()


def prevent_cache(response: Response):
    response.headers.update(PRIVATE_HEADERS)


file_router = APIRouter(
    prefix="/files", tags=["파일 업로드"], lifespan=file_lifespan,
    dependencies=[Depends(prevent_cache)],
)


def file_size_error():
    return HTTPException(413, "파일당 20MB, 요청당 최대 5개까지 업로드할 수 있습니다.")


async def limited_body(request: Request) -> AsyncIterator[bytes]:
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_REQUEST_SIZE:
            raise file_size_error()
        yield chunk


class UploadFormParser(MultiPartParser):
    def on_part_begin(self) -> None:
        super().on_part_begin()
        self.part_size = 0
        self.header_size = 0

    def on_part_data(self, data: bytes, start: int, end: int) -> None:
        self.part_size += end - start
        if self.part_size > MAX_FILE_SIZE:
            raise file_size_error()
        super().on_part_data(data, start, end)

    def count_header(self, size: int) -> None:
        self.header_size += size
        if self.header_size > 8 * 1024:
            raise HTTPException(400, "첨부 파일의 요청 헤더가 너무 큽니다.")

    def on_header_field(self, data: bytes, start: int, end: int) -> None:
        self.count_header(end - start)
        super().on_header_field(data, start, end)

    def on_header_value(self, data: bytes, start: int, end: int) -> None:
        self.count_header(end - start)
        super().on_header_value(data, start, end)

    def on_end(self) -> None:
        self.completed = True


@file_router.post(
    "/upload", status_code=201, response_model=list[FileInfo],
    openapi_extra={"requestBody": {"required": True, "content": {"multipart/form-data": {"schema": {
        "type": "object", "required": ["files"], "properties": {
            "files": {"type": "array", "minItems": 1, "maxItems": MAX_FILES,
                      "items": {"type": "string", "format": "binary"}},
        },
    }}}}},
)
async def upload(request: Request, user: FileMember, storage: Storage):
    content_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if content_type != "multipart/form-data":
        raise HTTPException(415, "multipart/form-data 요청이 필요합니다.")
    length = request.headers.get("content-length", "")
    if length.isascii() and length.isdecimal() and (len(length) > 10 or int(length) > MAX_REQUEST_SIZE):
        raise file_size_error()
    if not upload_slots.acquire(blocking=False):
        raise HTTPException(429, "동시 업로드 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.")
    try:
        parser = UploadFormParser(request.headers, limited_body(request), max_files=MAX_FILES, max_fields=0)
        parser.completed = False
        try:
            with anyio.fail_after(90):
                form = await parser.parse()
        except MultiPartException:
            raise HTTPException(400, "요청당 파일을 최대 5개까지 첨부할 수 있습니다. 요청 형식을 확인해 주세요.") from None
        except TimeoutError:
            raise HTTPException(408, "파일 전송 시간이 초과되었습니다.") from None
        except ClientDisconnect:
            raise HTTPException(400, "파일 전송이 중단되었습니다.") from None
        try:
            files = []
            for field, value in form.multi_items():
                if field != "files" or not isinstance(value, UploadFile):
                    raise HTTPException(422, "files 필드에 첨부 파일을 넣어 주세요.")
                files.append(value)
            if not files or not parser.completed:
                raise HTTPException(422, "첨부 파일이 없거나 업로드 요청이 완전하지 않습니다.")
            try:
                return await run_in_threadpool(storage.save, user.id, files)
            except OSError:
                raise HTTPException(503, "업로드 저장소에 파일을 기록할 수 없습니다.") from None
        finally:
            await form.close()
    finally:
        upload_slots.release()


@file_router.get("", response_model=list[FileInfo])
def list_files(user: FileMember, storage: Storage):
    return storage.list(user.id)


@file_router.get("/{file_id}", response_model=FileInfo)
def get_file(file_id: UUID, user: FileMember, storage: Storage):
    return storage.info(user.id, file_id)


@file_router.get("/{file_id}/preview", response_model=FilePreview)
def get_preview(file_id: UUID, user: FileMember, storage: Storage, sheet: Sheet = None):
    return storage.preview(user.id, file_id, sheet)


@file_router.get("/{file_id}/statistics", response_model=FileStatistics)
def get_statistics(file_id: UUID, user: FileMember, storage: Storage, sheet: Sheet = None):
    return storage.statistics(user.id, file_id, sheet)


@file_router.get(
    "/{file_id}/image", response_class=Response,
    responses={200: {"content": {mime: {"schema": {"type": "string", "format": "binary"}}
                                 for mime in ("image/png", "image/jpeg", "image/webp")}}},
)
def get_image(file_id: UUID, user: FileMember, storage: Storage):
    content, mime_type = storage.image(user.id, file_id)
    return Response(content, media_type=mime_type, headers=PRIVATE_HEADERS)


@file_router.delete("/{file_id}", status_code=204, response_class=Response)
def delete_file(file_id: UUID, user: FileMember, storage: Storage):
    storage.delete(user.id, file_id)
