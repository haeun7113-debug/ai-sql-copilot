"""Ownership and role checks using in-memory SQLite only."""
import unittest
from unittest.mock import patch

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import MetaData, create_engine, select
from sqlalchemy.dialects.oracle import NUMBER, VARCHAR2
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from core.security import get_current_user
from repository.database import get_db
from repository.models.member import User, UserSession
from repository.models.metadata_grant import MetadataGrant
from repository.models.metadata_owner import MetadataOwner
from repository.models.word import Word
from repository.models.term import Term
from repository.models.forbiddenWord_model import ForbiddenWord
from routers.word_router import word_router
from routers.term_router import term_router
from routers.forbiddenWord_router import forbiddenWord_router
from routers.schemaInfo_router import schemaInfo_router
from routers.member_router import admin_users_router


@compiles(NUMBER, "sqlite")
def sqlite_number(type_, compiler, **kw):
    return "NUMERIC"


@compiles(VARCHAR2, "sqlite")
def sqlite_varchar(type_, compiler, **kw):
    return compiler.visit_VARCHAR(type_, **kw)


class MetadataPermissionTests(unittest.TestCase):
    word_payload = dict(logical_nm="고객", physical_nm="CUST", data_type="DATE", domain_yn="Y", des="설명")
    forbidden_payload = dict(logical_nm="금지", physical_nm="BANNED", des="금지 설명")

    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool,
                                    execution_options={"schema_translate_map": {"SOLDESK_AI": None}})
        self.addCleanup(self.engine.dispose)
        for model in (User, UserSession, MetadataGrant):
            model.__table__.create(self.engine)
        with Session(self.engine) as db:
            for user_id, role in ((1, "M"), (10, "D"), (11, "D"), (12, "C")):
                db.add(User(id=user_id, user_id=f"user{user_id}", user_nm="테스트", user_pw="unused", auth=role))
            db.commit()
        # SQLite supplies integer IDs; production retains its Oracle sequences.
        metadata = MetaData()
        for model in (Word, Term, ForbiddenWord):
            table = model.__table__.to_metadata(metadata)
            table.c.id.server_default = None
            table.create(self.engine)
        MetadataOwner.__table__.create(self.engine)
        self.user = User(id=10, user_id="owner", auth="D")
        app = FastAPI()
        self.app = app
        app.include_router(admin_users_router)
        for router, prefix in ((word_router, "/dict/words"), (term_router, "/dict/terms"),
                               (forbiddenWord_router, "/dict/forbiddenWord"), (schemaInfo_router, "/schemaInfo")):
            app.include_router(router, prefix=prefix, dependencies=[Depends(get_current_user)])

        def session():
            with Session(self.engine) as db:
                yield db

        app.dependency_overrides[get_db] = session
        app.dependency_overrides[get_current_user] = lambda: self.user
        self.client = self.enterContext(TestClient(app))
        self.enterContext(patch("services.word.select_commonCode", return_value={"dType": [{"code_val": "DATE"}]}))

    def create_word(self):
        result = self.client.post("/dict/words", json=self.word_payload)
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            return db.scalar(select(Word.id))

    def test_word_ownership_and_legacy(self):
        word_id = self.create_word()
        path = f"/dict/words/{word_id}"
        with Session(self.engine) as db:
            self.assertEqual(db.get(MetadataOwner, ("word", word_id)).user_id, 10)
            db.add(Word(id=100, **{**self.word_payload, "physical_nm": "OLD"}))
            db.commit()
        self.assertTrue(self.client.get(path).json()["can_edit"])
        self.assertEqual(self.client.put(path, json=self.word_payload).status_code, 200)
        self.assertFalse(self.client.get("/dict/words/100").json()["can_edit"])
        self.assertEqual(self.client.delete("/dict/words/100").status_code, 403)
        self.user = User(id=11, auth="D")
        self.assertFalse(self.client.get(path).json()["can_edit"])
        self.assertEqual(self.client.put(path, json=self.word_payload).status_code, 403)
        self.assertEqual(self.client.delete(path).status_code, 403)
        self.user = User(id=10, auth="C")
        self.assertEqual(self.client.get("/dict/words?keyword=고객").status_code, 200)
        self.assertFalse(self.client.get(path).json()["can_edit"])
        self.assertEqual(self.client.delete(path).status_code, 403)
        self.user = User(id=1, auth="M")
        self.assertTrue(self.client.get(path).json()["can_edit"])
        self.assertEqual(self.client.put(path, json=self.word_payload).status_code, 200)
        self.assertEqual(self.client.delete("/dict/words/100").status_code, 200)
        self.user = User(id=10, auth="D")
        self.assertEqual(self.client.delete(path).status_code, 200)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(MetadataOwner, ("word", word_id)))

    def test_forbidden_ownership_and_role(self):
        path = "/dict/forbiddenWord"
        result = self.client.post(path, json={**self.forbidden_payload, "user_id": 11})
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            target_id = db.scalar(select(ForbiddenWord.id))
            self.assertEqual(db.get(MetadataOwner, ("forbidden", target_id)).user_id, 10)
        detail = f"{path}/{target_id}"
        self.assertEqual(self.client.put(detail, json=self.forbidden_payload).status_code, 200)
        self.user = User(id=11, auth="D")
        self.assertFalse(self.client.get(path).json()["items"][0]["can_edit"])
        self.assertEqual(self.client.put(detail, json=self.forbidden_payload).status_code, 403)
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.put(detail, json=self.forbidden_payload).status_code, 200)
        self.user = User(id=10, auth="C")
        self.assertEqual(self.client.get(detail).status_code, 200)
        self.assertFalse(self.client.get(detail).json()["can_edit"])
        self.assertEqual(self.client.put(detail, json=self.forbidden_payload).status_code, 403)

    def test_customer_mutations_denied_before_services(self):
        self.user = User(id=10, auth="C")
        for method, path, payload in (
            ("POST", "/dict/words", self.word_payload),
            ("PUT", "/dict/words/1", self.word_payload),
            ("DELETE", "/dict/words/1", None),
            ("POST", "/dict/forbiddenWord", self.forbidden_payload),
            ("PUT", "/dict/forbiddenWord/1", self.forbidden_payload),
            ("POST", "/dict/terms", {"word_ids": [1], "term_desc": "설명"}),
            ("POST", "/schemaInfo/collect", None),
        ):
            with self.subTest(method=method, path=path):
                self.assertEqual(self.client.request(method, path, json=payload).status_code, 403)
        self.assertEqual(self.client.get("/dict/terms").status_code, 200)

    def test_term_owner_recorded(self):
        word_id = self.create_word()
        result = self.client.post("/dict/terms", json={"word_ids": [word_id], "term_desc": "용어 설명"})
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            self.assertEqual(db.get(MetadataOwner, ("term", result.json()["id"])).user_id, 10)

    def test_creation_rolls_back_when_ownership_fails(self):
        for path, payload, model, kind in (
            ("/dict/words", self.word_payload, Word, "word"),
            ("/dict/forbiddenWord", self.forbidden_payload, ForbiddenWord, "forbidden"),
        ):
            with self.subTest(path=path):
                service = "word" if kind == "word" else "forbiddenWord_service"
                with patch(f"services.{service}.record_owner", side_effect=RuntimeError("ownership failed")):
                    with self.assertRaises(RuntimeError):
                        self.client.post(path, json=payload)
                with Session(self.engine) as db:
                    self.assertIsNone(db.scalar(select(model.id)))

    def test_missing_permission_tables_keep_dictionary_visible(self):
        word_id = self.create_word()
        result = self.client.post("/dict/forbiddenWord", json=self.forbidden_payload)
        self.assertEqual(result.status_code, 200, result.text)
        MetadataGrant.__table__.drop(self.engine)
        MetadataOwner.__table__.drop(self.engine)
        for path in ("/dict/forbiddenWord", "/dict/words"):
            result = self.client.get(path)
            self.assertEqual(result.status_code, 200, result.text)
            self.assertEqual(len(result.json()["items"]), 1)
            self.assertFalse(result.json()["items"][0]["can_edit"])
        result = self.client.put(f"/dict/words/{word_id}", json=self.word_payload)
        self.assertEqual(result.status_code, 503, result.text)
        result = self.client.post("/dict/forbiddenWord", json=self.forbidden_payload)
        self.assertEqual(result.status_code, 503, result.text)
        with Session(self.engine) as db:
            self.assertEqual(len(db.scalars(select(ForbiddenWord.id)).all()), 1)
        self.user = User(id=1, auth="M")
        result = self.client.get("/admin/users/11/metadata-permissions")
        self.assertEqual(result.status_code, 200, result.text)
        self.assertFalse(result.json()["available"])
        result = self.client.put("/admin/users/11/metadata-permissions", json={"resources": ["forbidden"]})
        self.assertEqual(result.status_code, 503, result.text)

    def test_administrator_grants_scoped_access_and_revokes_immediately(self):
        word_id = self.create_word()
        self.assertEqual(self.client.post("/dict/forbiddenWord", json=self.forbidden_payload).status_code, 200)
        with Session(self.engine) as db:
            forbidden_id = db.scalar(select(ForbiddenWord.id))
        forbidden = f"/dict/forbiddenWord/{forbidden_id}"
        permissions = "/admin/users/11/metadata-permissions"
        self.user = User(id=11, auth="D")
        self.assertEqual(self.client.put(forbidden, json=self.forbidden_payload).status_code, 403)
        self.assertEqual(self.client.get(permissions).status_code, 403)
        self.assertEqual(self.client.put(permissions, json={"resources": ["forbidden"]}).status_code, 403)
        self.user = User(id=1, auth="M")
        result = self.client.put(permissions, json={"resources": ["forbidden", "forbidden"]})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["resources"], ["forbidden"])
        with Session(self.engine) as db:
            self.assertEqual(db.get(MetadataGrant, (11, "forbidden")).granted_by, 1)
            self.assertEqual(db.get(User, 11).auth, "D")
        self.user = User(id=11, auth="D")
        self.assertTrue(self.client.get(forbidden).json()["can_edit"])
        self.assertEqual(self.client.put(forbidden, json=self.forbidden_payload).status_code, 200)
        self.assertEqual(self.client.put(f"/dict/words/{word_id}", json=self.word_payload).status_code, 403)
        self.assertEqual(self.client.delete(f"/dict/words/{word_id}").status_code, 403)
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.put(permissions, json={"resources": []}).status_code, 200)
        self.user = User(id=11, auth="D")
        self.assertFalse(self.client.get(forbidden).json()["can_edit"])
        self.assertEqual(self.client.put(forbidden, json=self.forbidden_payload).status_code, 403)
        # Word permission also permits deleting shared legacy data and cleans ownership.
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.put(permissions, json={"resources": ["word"]}).status_code, 200)
        self.user = User(id=11, auth="D")
        self.assertEqual(self.client.delete(f"/dict/words/{word_id}").status_code, 200)

    def test_permission_input_validation_and_role_downgrade_cleanup(self):
        self.user = User(id=1, auth="M")
        permissions = "/admin/users/11/metadata-permissions"
        for target in (1, 12):
            result = self.client.put(f"/admin/users/{target}/metadata-permissions", json={"resources": ["word"]})
            self.assertEqual(result.status_code, 409, result.text)
        self.assertEqual(self.client.put("/admin/users/999/metadata-permissions", json={"resources": []}).status_code, 404)
        for payload in ({"resources": ["admin"]}, {"resources": [], "granted_by": 11}):
            self.assertEqual(self.client.put(permissions, json=payload).status_code, 422)
        self.assertEqual(self.client.put(permissions, json={"resources": ["word"]}).status_code, 200)
        self.assertEqual(self.client.patch("/admin/users/11/role", json={"auth": "C"}).status_code, 200)
        self.assertEqual(self.client.patch("/admin/users/11/role", json={"auth": "D"}).status_code, 200)
        self.assertEqual(self.client.get(permissions).json()["resources"], [])
        self.user = User(id=12, auth="C")
        self.assertEqual(self.client.put(permissions, json={"resources": ["word"]}).status_code, 403)
        self.app.dependency_overrides.pop(get_current_user)
        self.assertEqual(self.client.get(permissions).status_code, 401)

    def test_missing_grant_table_preserves_owner_access(self):
        word_id = self.create_word()
        MetadataGrant.__table__.drop(self.engine)
        self.assertTrue(self.client.get(f"/dict/words/{word_id}").json()["can_edit"])
        self.assertEqual(self.client.put(f"/dict/words/{word_id}", json=self.word_payload).status_code, 200)

    def test_unrelated_database_failures_are_not_hidden(self):
        from sqlalchemy.exc import OperationalError
        from sqlite3 import OperationalError as SQLiteError
        from services.metadata_permissions import editable_ids

        failure = OperationalError("SELECT", {}, SQLiteError("database is locked"))
        with Session(self.engine) as db, patch.object(db, "scalars", side_effect=failure):
            with self.assertRaises(OperationalError):
                editable_ids(db, "word", [1], self.user)
