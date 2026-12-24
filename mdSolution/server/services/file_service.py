from datetime import UTC, datetime, timedelta
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from time import monotonic, time
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
import psutil
from starlette.datastructures import UploadFile

from schemas.file import FileInfo, FilePreview, FileStatistics
from services.file_parser import MAX_PREVIEW_ROWS

MAX_FILE_SIZE = 20 * 1024 * 1024
MAX_FILES = 5
PARSE_SECONDS = 45
PARSE_MEMORY = 512 * 1024 * 1024
PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ROOT = PROJECT_ROOT / "data" / "uploads"
PARSER = Path(__file__).with_name("file_parser.py").resolve()
FORMATS = {
    ".csv": ("table", "text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"),
    ".xlsx": ("table", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "application/zip", "application/x-zip-compressed", "application/vnd.ms-excel"),
    ".json": ("table", "application/json", "text/json", "text/plain"),
    ".txt": ("text", "text/plain"),
    ".pdf": ("text", "application/pdf"),
    ".png": ("image", "image/png"),
    ".jpg": ("image", "image/jpeg"),
    ".jpeg": ("image", "image/jpeg"),
    ".webp": ("image", "image/webp"),
}


class UploadSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    upload_dir: Path = DEFAULT_ROOT
    upload_ttl_hours: int = Field(default=24, ge=1, le=168)


def run_parser(directory: Path, extension: str) -> list[str]:
    # Keep server settings and credentials out of the parser process environment.
    env = {key: os.environ[key] for key in ("SystemRoot", "WINDIR", "TEMP", "TMP", "LANG") if key in os.environ}
    env.update(OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    try:
        with subprocess.Popen(
            [sys.executable, "-I", str(PARSER), str(directory), extension],
            cwd=directory, env=env, stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        ) as process:
            deadline = monotonic() + PARSE_SECONDS
            try:
                monitor = psutil.Process(process.pid)
                while process.poll() is None:
                    try:
                        memory = monitor.memory_info().rss
                    except psutil.NoSuchProcess:
                        break
                    if monotonic() >= deadline:
                        raise HTTPException(422, "파일 처리 시간 한도를 초과했습니다.")
                    if memory > PARSE_MEMORY:
                        raise HTTPException(422, "파일 처리 메모리 한도를 초과했습니다.")
                    try:
                        process.wait(timeout=0.1)
                    except subprocess.TimeoutExpired:
                        continue
            finally:
                if process.poll() is None:
                    process.kill()
            if process.wait() != 0:
                raise ValueError
        result_path = directory / "parsed.json"
        result = json.loads(result_path.read_text(encoding="utf-8"))
        result_path.unlink()
    except (OSError, ValueError, psutil.Error):
        raise HTTPException(422, "파일을 처리할 수 없습니다. 형식과 분석 한도를 확인해 주세요.") from None
    if "error" in result:
        raise HTTPException(422, result["error"])
    return result["sheets"]


def validate_file(file: UploadFile) -> tuple[str, str, str, str]:
    name = file.filename or ""
    if (not name or len(name) > 255 or any(char in name for char in "/\\:")
            or any(ord(char) < 32 or ord(char) == 127 for char in name)):
        raise HTTPException(422, "파일 이름을 확인해 주세요.")
    extension = Path(name).suffix.lower()
    if extension not in FORMATS:
        raise HTTPException(415, "지원하지 않는 파일 확장자입니다.")
    kind, mime_type, *aliases = FORMATS[extension]
    declared = (file.content_type or "").partition(";")[0].strip().lower()
    if declared not in ("", "application/octet-stream", mime_type, *aliases):
        raise HTTPException(415, f"{name}의 확장자와 MIME 유형이 일치하지 않습니다.")
    return name, extension, kind, mime_type


def missing_file():
    return HTTPException(404, "파일을 찾을 수 없거나 보관 기간이 만료되었습니다.")


class FileService:
    def __init__(self):
        settings = UploadSettings()
        self.root = settings.upload_dir.resolve()
        front_root = (PROJECT_ROOT / "mdSolution" / "front").resolve()
        if self.root.is_relative_to(front_root):
            raise RuntimeError("UPLOAD_DIR must be outside the frontend directory.")
        self.ttl = timedelta(hours=settings.upload_ttl_hours)

    def owner_directory(self, owner_id: int) -> Path:
        return self.root / str(owner_id)

    def save(self, owner_id: int, files: list[UploadFile]) -> list[FileInfo]:
        validated = [validate_file(file) for file in files]
        owner = self.owner_directory(owner_id)
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        owner.mkdir(mode=0o700, exist_ok=True)
        staged = []
        published = []
        results = []
        try:
            for file, (name, extension, kind, mime_type) in zip(files, validated, strict=True):
                file_id = uuid4()
                directory = owner / f".pending-{file_id.hex}"
                directory.mkdir(mode=0o700)
                staged.append(directory)
                size = 0
                with (directory / "original").open("xb") as original:
                    while chunk := file.file.read(256 * 1024):
                        size += len(chunk)
                        if size > MAX_FILE_SIZE:
                            raise HTTPException(413, "파일당 최대 20MB까지 업로드할 수 있습니다.")
                        original.write(chunk)
                if not size:
                    raise HTTPException(422, "빈 파일은 업로드할 수 없습니다.")
                try:
                    sheets = run_parser(directory, extension)
                except HTTPException as error:
                    raise HTTPException(error.status_code, f"{name} · {error.detail}") from None
                now = datetime.now(UTC)
                info = FileInfo(
                    id=file_id, name=name, size=size, extension=extension, kind=kind,
                    mime_type=mime_type, uploaded_at=now, expires_at=now + self.ttl, sheets=sheets,
                )
                (directory / "metadata.json").write_text(info.model_dump_json(), encoding="utf-8")
                results.append(info)
            for directory, info in zip(staged, results, strict=True):
                published.append(directory.rename(owner / info.id.hex))
            return results
        except BaseException:
            for directory in published:
                shutil.rmtree(directory, ignore_errors=True)
            raise
        finally:
            for directory in staged:
                shutil.rmtree(directory, ignore_errors=True)

    def info(self, owner_id: int, file_id: UUID) -> FileInfo:
        directory = self.owner_directory(owner_id) / file_id.hex
        try:
            info = self.read_info(directory)
        except (FileNotFoundError, ValueError):
            raise missing_file() from None
        if info.expires_at <= datetime.now(UTC):
            raise missing_file()
        return info

    @staticmethod
    def read_info(directory: Path) -> FileInfo:
        return FileInfo.model_validate_json((directory / "metadata.json").read_bytes())

    def list(self, owner_id: int) -> list[FileInfo]:
        owner = self.owner_directory(owner_id)
        if not owner.is_dir():
            return []
        now = datetime.now(UTC)
        results = []
        for directory in owner.iterdir():
            if directory.name.startswith(".") or not directory.is_dir():
                continue
            try:
                info = self.read_info(directory)
            except (FileNotFoundError, ValueError):
                continue
            if info.expires_at > now:
                results.append(info)
        return sorted(results, key=lambda info: info.uploaded_at, reverse=True)

    def read_result(self, owner_id: int, file_id: UUID, info: FileInfo, sheet: str | None):
        if sheet is not None and sheet not in info.sheets:
            raise HTTPException(422, "해당 Excel 시트를 찾을 수 없습니다.")
        index = info.sheets.index(sheet) if sheet is not None else 0
        try:
            data = self.owner_directory(owner_id) / file_id.hex / f"{index}.json"
            return json.loads(data.read_bytes())
        except FileNotFoundError:
            raise missing_file() from None

    def preview(self, owner_id: int, file_id: UUID, sheet: str | None = None) -> FilePreview:
        info = self.info(owner_id, file_id)
        if info.kind == "image" and sheet is None:
            return FilePreview(kind="image")
        result = self.read_result(owner_id, file_id, info, sheet)
        return FilePreview.model_validate(result["preview"])

    def statistics(self, owner_id: int, file_id: UUID, sheet: str | None = None) -> FileStatistics:
        info = self.info(owner_id, file_id)
        if info.kind != "table":
            raise HTTPException(422, "구조화된 데이터 파일에서만 통계를 조회할 수 있습니다.")
        result = self.read_result(owner_id, file_id, info, sheet)
        return FileStatistics.model_validate(result["statistics"])

    def image(self, owner_id: int, file_id: UUID) -> tuple[bytes, str]:
        info = self.info(owner_id, file_id)
        if info.kind != "image":
            raise HTTPException(422, "이미지 파일만 조회할 수 있습니다.")
        try:
            return (self.owner_directory(owner_id) / file_id.hex / "original").read_bytes(), info.mime_type
        except FileNotFoundError:
            raise missing_file() from None

    def analysis_context(
        self, owner_id: int, file_id: UUID, *, columns: list[str], row_limit: int = 0,
        sheet: str | None = None,
    ) -> tuple[FilePreview, FileStatistics]:
        """Return a column projection of verified statistics and optional preview rows."""
        info = self.info(owner_id, file_id)
        if info.kind != "table" or not 0 <= row_limit <= MAX_PREVIEW_ROWS:
            raise HTTPException(422, "파일 종류 또는 데이터 요청 범위를 확인해 주세요.")
        result = self.read_result(owner_id, file_id, info, sheet)
        preview = FilePreview.model_validate(result["preview"])
        stats = FileStatistics.model_validate(result["statistics"])
        positions = {column.name: index for index, column in enumerate(preview.columns)}
        if not columns or len(set(columns)) != len(columns) or any(name not in positions for name in columns):
            raise HTTPException(422, "요청한 분석 컬럼을 확인해 주세요.")
        preview.columns = [preview.columns[positions[name]] for name in columns]
        preview.rows = [[row[positions[name]] for name in columns] for row in preview.rows[:row_limit]]
        preview.truncated = stats.row_count > len(preview.rows)
        stats.numeric = {name: stats.numeric[name] for name in columns if name in stats.numeric}
        stats.missing_by_column = {name: stats.missing_by_column[name] for name in columns}
        # File-wide row/column/missing/duplicate totals retain their original scope.
        return preview, stats

    def delete(self, owner_id: int, file_id: UUID):
        self.info(owner_id, file_id)
        source = self.owner_directory(owner_id) / file_id.hex
        try:
            self.discard(source)
        except FileNotFoundError:
            raise missing_file() from None

    @staticmethod
    def discard(directory: Path):
        deleted = directory.rename(directory.with_name(f".deleted-{uuid4().hex}"))
        shutil.rmtree(deleted, ignore_errors=True)

    def cleanup(self):
        if not self.root.is_dir():
            return
        now = datetime.now(UTC)
        for owner in self.root.iterdir():
            if not owner.name.isdecimal() or not owner.is_dir():
                continue
            for directory in owner.iterdir():
                if not directory.is_dir():
                    continue
                try:
                    if directory.name.startswith((".pending-", ".deleted-")):
                        if time() - directory.stat().st_mtime > 3600:
                            shutil.rmtree(directory, ignore_errors=True)
                    elif self.read_info(directory).expires_at <= now:
                        self.discard(directory)
                except (OSError, ValueError):
                    # Another worker may have removed it, or a reader still has it open.
                    continue
