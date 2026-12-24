import io
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import UUID
from zipfile import ZipFile

from fastapi.testclient import TestClient
from openpyxl import Workbook
from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from core.security import token_hash, utc_now
from main import app
from repository.database import get_db
from repository.models.member import User, UserSession
from services.file_service import FileService, MAX_FILE_SIZE

# Reuse the Oracle type adapters already used by the member tests.
from tests import test_member  # noqa: F401


class FileTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.dict(os.environ, {"UPLOAD_DIR": str(self.root), "UPLOAD_TTL_HOURS": "24"}))
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
            execution_options={"schema_translate_map": {"SOLDESK_AI": None}},
        )
        self.addCleanup(engine.dispose)
        User.__table__.create(engine)
        UserSession.__table__.create(engine)
        with Session(engine) as db:
            for index, role in enumerate(("C", "D", "M", "X"), 1):
                db.add(User(id=index, user_id=role, user_pw="unused", user_nm=role, auth=role))
                db.add(UserSession(
                    token_hash=token_hash(f"test-session-{role}"), user_id=index,
                    expires_at=utc_now() + timedelta(hours=1),
                ))
            db.add(UserSession(
                token_hash=token_hash("test-session-expired"), user_id=1,
                expires_at=utc_now() - timedelta(hours=1),
            ))
            db.commit()

        def test_db():
            with Session(engine) as db:
                yield db

        self.enterContext(patch.dict(app.dependency_overrides, {get_db: test_db}))
        self.client = self.enterContext(TestClient(app))

    @staticmethod
    def headers(role="C"):
        return {"Authorization": f"Bearer test-session-{role}"}

    def upload(self, *files, role="C"):
        return self.client.post(
            "/files/upload", files=[("files", file) for file in files],
            headers=self.headers(role) if role else {},
        )

    def uploaded(self, *files, role="C"):
        response = self.upload(*files, role=role)
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_csv_preview_statistics_original_and_delete(self):
        csv = ("지점,매출\n서울,10\n서울,10\n부산,\n" + "\n".join(f"지점{i},{i}" for i in range(23))).encode("cp949")
        [info] = self.uploaded(("매출.csv", csv, "text/csv"))
        url = f"/files/{info['id']}"
        headers = self.headers()
        self.assertEqual(info["size"], len(csv))
        self.assertEqual(info["mime_type"], "text/csv")
        self.assertEqual(self.client.get("/files", headers=headers).json(), [info])
        self.assertEqual(self.client.get(url, headers=headers).json(), info)
        preview = self.client.get(f"{url}/preview", headers=headers).json()
        self.assertEqual(len(preview["rows"]), 20)
        self.assertEqual(preview["rows"][:3], [["서울", 10], ["서울", 10], ["부산", None]])
        self.assertTrue(preview["truncated"])
        stats = self.client.get(f"{url}/statistics", headers=headers).json()
        self.assertEqual((stats["row_count"], stats["column_count"]), (26, 2))
        self.assertEqual(stats["missing_by_column"], {"지점": 0, "매출": 1})
        self.assertEqual(stats["duplicate_count"], 1)
        self.assertEqual(stats["numeric"]["매출"], {"sum": 273, "mean": 273 / 25, "min": 0, "max": 22})
        directory = self.root / "1" / info["id"].replace("-", "")
        self.assertEqual((directory / "original").read_bytes(), csv)
        projected, validated = FileService().analysis_context(
            1, UUID(info["id"]), columns=["매출"], row_limit=2,
        )
        self.assertEqual(projected.rows, [[10], [10]])
        self.assertEqual(list(validated.missing_by_column), ["매출"])
        self.assertEqual(self.client.delete(url, headers=headers).status_code, 204)
        self.assertFalse(directory.exists())
        self.assertEqual(self.client.get(url, headers=headers).status_code, 404)
        self.assertEqual(self.client.get("/files", headers=headers).json(), [])

    def test_excel_sheets_and_json(self):
        workbook = Workbook()
        workbook.active.title = "서울"
        workbook.active.append(["매출", "유형"])
        workbook.active.append([20, "오프라인"])
        sheet = workbook.create_sheet("부산")
        sheet.append(["매출"])
        sheet.append([30])
        sheet.append([40])
        stream = io.BytesIO()
        workbook.save(stream)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        excel, json_file = self.uploaded(
            ("매출.xlsx", stream.getvalue(), mime),
            ("data.json", b'{"x":[1,2],"label":["a","b"]}', "application/json"),
        )
        self.assertEqual(excel["sheets"], ["서울", "부산"])
        excel_url = f"/files/{excel['id']}"
        headers = self.headers()
        preview = self.client.get(f"{excel_url}/preview", headers=headers).json()
        self.assertEqual(preview["rows"], [[20, "오프라인"]])
        stats = self.client.get(f"{excel_url}/statistics", params={"sheet": "부산"}, headers=headers).json()
        self.assertEqual(stats["numeric"]["매출"], {"sum": 70, "mean": 35, "min": 30, "max": 40})
        self.assertEqual(self.client.get(f"{excel_url}/preview", params={"sheet": "../부산"}, headers=headers).status_code, 422)
        preview = self.client.get(f"/files/{json_file['id']}/preview", headers=headers).json()
        self.assertEqual(preview["rows"], [[1, "a"], [2, "b"]])

    def test_text_pdf_and_image(self):
        pdf = PdfWriter()
        page = pdf.add_blank_page(width=100, height=100)
        page[NameObject("/Resources")] = DictionaryObject({
            NameObject("/Font"): DictionaryObject({
                NameObject("/F1"): DictionaryObject({
                    NameObject("/Type"): NameObject("/Font"),
                    NameObject("/Subtype"): NameObject("/Type1"),
                    NameObject("/BaseFont"): NameObject("/Helvetica"),
                }),
            }),
        })
        content = DecodedStreamObject()
        content.set_data(b"BT /F1 12 Tf 0 0 Td (Example PDF) Tj ET")
        page.replace_contents(content)
        document = io.BytesIO()
        pdf.write(document)
        image = io.BytesIO()
        Image.new("RGB", (3, 2), "red").save(image, "PNG")
        text, pdf_info, image_info = self.uploaded(
            ("note.txt", "메모".encode("utf-8-sig"), "text/plain"),
            ("sample.pdf", document.getvalue(), "application/pdf"),
            ("sample.png", image.getvalue(), "image/png"),
        )
        headers = self.headers()
        self.assertEqual(self.client.get(f"/files/{text['id']}/preview", headers=headers).json()["text"], "메모")
        self.assertIn("Example PDF", self.client.get(f"/files/{pdf_info['id']}/preview", headers=headers).json()["text"])
        url = f"/files/{image_info['id']}"
        self.assertEqual(self.client.get(f"{url}/preview", headers=headers).json()["kind"], "image")
        self.assertEqual(self.client.get(f"{url}/statistics", headers=headers).status_code, 422)
        response = self.client.get(f"{url}/image", headers=headers)
        self.assertEqual(response.content, image.getvalue())
        self.assertEqual(response.headers["cache-control"], "private, no-store")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")

    def test_authentication_and_owner_checks(self):
        sample = ("data.csv", b"a,b\n1,2\n", "text/csv")
        for role, status in [(None, 401), ("expired", 401), ("X", 403)]:
            self.assertEqual(self.upload(sample, role=role).status_code, status)
        for role in ("C", "D", "M"):
            [info] = self.uploaded(sample, role=role)
            url = f"/files/{info['id']}"
            for suffix in ("", "/preview", "/statistics", "/image"):
                self.assertEqual(self.client.get(url + suffix).status_code, 401)
                for other_role in set(("C", "D", "M")) - {role}:
                    self.assertEqual(self.client.get(url + suffix, headers=self.headers(other_role)).status_code, 404)
            self.assertEqual(self.client.delete(url).status_code, 401)
            other = self.headers("M" if role != "M" else "C")
            self.assertEqual(self.client.get("/files", headers=other).json(), [])
            self.assertEqual(self.client.delete(url, headers=other).status_code, 404)
            self.assertEqual(self.client.get(url, headers=self.headers(role)).status_code, 200)
            self.assertEqual(self.client.delete(url, headers=self.headers(role)).status_code, 204)
        self.assertEqual(self.client.get("/files").status_code, 401)
        self.assertEqual(self.client.get("/files", headers=self.headers("D")).json(), [])
        spoof = self.client.post(
            "/files/upload", headers=self.headers(), files={"files": sample}, data={"user_id": "2"},
        )
        self.assertEqual(spoof.status_code, 400)

    def test_validation_and_failed_batch_cleanup(self):
        sample = ("good.csv", b"a\n1\n", "text/csv")
        with io.BytesIO() as stream:
            with ZipFile(stream, "w") as archive:
                archive.writestr("xl/workbook.xml", b"<workbook/>")
                archive.writestr("[Content_Types].xml", b"macroEnabled")
            hidden_macro = stream.getvalue()
        for attachment, status in (
            (("bad.exe", b"MZ", "application/octet-stream"), 415),
            (("../bad.csv", b"col\n1\n", "text/csv"), 422),
            (("bad.pdf", b"not pdf", "text/plain"), 415),
            (("bad.pdf", b"not pdf", "application/pdf"), 422),
            (("bad.jpg", b"<html>not an image</html>", "image/jpeg"), 422),
            (("bad.csv", b"PK\x03\x04data", "text/csv"), 422),
            (("macros.xlsx", hidden_macro, "application/zip"), 422),
            (("empty.csv", b"", "text/csv"), 422),
            (("large.txt", b"x" * (MAX_FILE_SIZE + 1), "text/plain"), 413),
        ):
            with self.subTest(name=attachment[0]):
                response = self.upload(attachment)
                self.assertEqual(response.status_code, status, response.text)
        self.assertEqual(self.upload(*(sample,) * 6).status_code, 400)
        response = self.upload(sample, ("broken.json", b"{broken", "application/json"))
        self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual(self.client.get("/files", headers=self.headers()).json(), [])
        self.assertEqual(list((self.root / "1").iterdir()), [])

    def test_expiry_cleanup_and_openapi(self):
        [info] = self.uploaded(("note.txt", b"temporary", "text/plain"))
        directory = self.root / "1" / info["id"].replace("-", "")
        with patch("services.file_service.datetime") as clock:
            clock.now.return_value = datetime.now(UTC) + timedelta(days=2)
            self.assertEqual(self.client.get(f"/files/{info['id']}", headers=self.headers()).status_code, 404)
            self.assertEqual(self.client.get("/files", headers=self.headers()).json(), [])
            FileService().cleanup()
        self.assertFalse(directory.exists())
        schema = self.client.get("/openapi.json").json()["paths"]["/files/upload"]["post"]
        fields = schema["requestBody"]["content"]["multipart/form-data"]["schema"]["properties"]
        self.assertEqual(fields["files"]["items"]["format"], "binary")
        self.assertEqual(fields["files"]["maxItems"], 5)
        self.assertEqual(schema["security"], [{"HTTPBearer": []}])
