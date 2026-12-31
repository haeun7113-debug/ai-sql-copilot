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
        # Seed historical developer-owned data independently of registration access.
        from schemas.word import WordCreate
        from services.word import create

        with Session(self.engine) as db:
            return create(db, WordCreate(**self.word_payload), self.user).id

    def test_word_registration_is_master_only(self):
        with patch("routers.word_router.create") as create:
            for role in ("D", "C"):
                with self.subTest(role=role):
                    self.user = User(id=10, auth=role)
                    result = self.client.post("/dict/words", json=self.word_payload)
                    self.assertEqual(result.status_code, 403, result.text)
                    self.assertEqual(self.client.get("/dict/words").status_code, 200)
            create.assert_not_called()
        with Session(self.engine) as db:
            self.assertIsNone(db.scalar(select(Word.id)))
        self.user = User(id=1, auth="M")
        result = self.client.post("/dict/words", json=self.word_payload)
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            word_id = db.scalar(select(Word.id))
            self.assertEqual(db.get(MetadataOwner, ("word", word_id)).user_id, 1)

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
        with patch("routers.forbiddenWord_router.create") as create:
            self.assertEqual(self.client.post(path, json=self.forbidden_payload).status_code, 403)
            create.assert_not_called()
        self.user = User(id=1, auth="M")
        result = self.client.post(path, json={**self.forbidden_payload, "user_id": 11})
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            target_id = db.scalar(select(ForbiddenWord.id))
            self.assertEqual(db.get(MetadataOwner, ("forbidden", target_id)).user_id, 1)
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

    def test_legacy_forbidden_owner_and_grant_are_read_only_for_developer(self):
        with Session(self.engine) as db:
            db.add(ForbiddenWord(id=100, **self.forbidden_payload))
            db.add(MetadataOwner(resource_type="forbidden", resource_id=100, user_id=10))
            db.add(MetadataGrant(user_id=10, resource_type="forbidden", granted_by=1))
            db.commit()
        path = "/dict/forbiddenWord/100"
        self.assertFalse(self.client.get(path).json()["can_edit"])
        with patch("routers.forbiddenWord_router.update") as update:
            self.assertEqual(self.client.put(path, json=self.forbidden_payload).status_code, 403)
            update.assert_not_called()
        from services.forbiddenWord_service import create, update
        from schemas.forbiddenWord import ForbiddenWordUpSert
        from fastapi import HTTPException
        from unittest.mock import MagicMock
        for operation in (lambda db: create(db, ForbiddenWordUpSert(**self.forbidden_payload), self.user),
                          lambda db: update(db, 100, ForbiddenWordUpSert(**self.forbidden_payload), self.user)):
            db = MagicMock()
            with self.assertRaises(HTTPException) as error:
                operation(db)
            self.assertEqual(error.exception.status_code, 403)
            db.query.assert_not_called()
            db.get.assert_not_called()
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
        self.user = User(id=1, auth="M")
        result = self.client.post("/dict/terms", json={"word_ids": [word_id], "term_desc": "용어 설명"})
        self.assertEqual(result.status_code, 200, result.text)
        with Session(self.engine) as db:
            self.assertEqual(db.get(MetadataOwner, ("term", result.json()["id"])).user_id, 1)

    def test_term_registration_is_master_only_even_with_legacy_grant(self):
        word_id = self.create_word()
        with Session(self.engine) as db:
            db.add(MetadataGrant(user_id=10, resource_type="term", granted_by=1))
            db.commit()
        with patch("routers.term_router.create_term") as create:
            for role in ("D", "C"):
                with self.subTest(role=role):
                    self.user = User(id=10, auth=role)
                    result = self.client.post("/dict/terms", json={
                        "word_ids": [word_id], "term_desc": "차단 대상",
                    })
                    self.assertEqual(result.status_code, 403, result.text)
                    self.assertEqual(self.client.get("/dict/terms").status_code, 200)
            create.assert_not_called()
        with Session(self.engine) as db:
            self.assertIsNone(db.scalar(select(Term.id)))

    def test_creation_rolls_back_when_ownership_fails(self):
        self.user = User(id=1, auth="M")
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
        self.user = User(id=1, auth="M")
        result = self.client.post("/dict/forbiddenWord", json=self.forbidden_payload)
        self.assertEqual(result.status_code, 200, result.text)
        self.user = User(id=10, auth="D")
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
        self.assertEqual(result.status_code, 403, result.text)
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.post("/dict/forbiddenWord", json=self.forbidden_payload).status_code, 503)
        with Session(self.engine) as db:
            self.assertEqual(len(db.scalars(select(ForbiddenWord.id)).all()), 1)

    def test_detailed_permission_routes_removed(self):
        permissions = "/admin/users/11/metadata-permissions"
        for role in ("M", "D", "C"):
            with self.subTest(role=role):
                self.user = User(id=1 if role == "M" else 11, auth=role)
                self.assertEqual(self.client.get(permissions).status_code, 404)
                self.assertEqual(self.client.put(permissions, json={"resources": ["word"]}).status_code, 404)
        self.assertFalse(any("metadata-permissions" in path for path in self.app.openapi()["paths"]))

    def test_legacy_grants_do_not_allow_other_users_data_changes(self):
        word_id = self.create_word()
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.post("/dict/forbiddenWord", json=self.forbidden_payload).status_code, 200)
        with Session(self.engine) as db:
            forbidden_id = db.scalar(select(ForbiddenWord.id))
            for resource in ("word", "forbidden"):
                db.add(MetadataGrant(user_id=11, resource_type=resource, granted_by=1))
            db.commit()
        word = f"/dict/words/{word_id}"
        forbidden = f"/dict/forbiddenWord/{forbidden_id}"
        self.user = User(id=11, auth="D")
        for path, payload in ((word, self.word_payload), (forbidden, self.forbidden_payload)):
            with self.subTest(path=path):
                self.assertFalse(self.client.get(path).json()["can_edit"])
                self.assertEqual(self.client.put(path, json=payload).status_code, 403)
        self.assertEqual(self.client.delete(word).status_code, 403)
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.put(forbidden, json=self.forbidden_payload).status_code, 200)
        self.assertEqual(self.client.delete(word).status_code, 200)

    def test_role_downgrade_cleans_legacy_grants(self):
        with Session(self.engine) as db:
            db.add(MetadataGrant(user_id=11, resource_type="word", granted_by=1))
            db.commit()
        self.user = User(id=1, auth="M")
        self.assertEqual(self.client.patch("/admin/users/11/role", json={"auth": "C"}).status_code, 200)
        self.assertEqual(self.client.patch("/admin/users/11/role", json={"auth": "D"}).status_code, 200)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(MetadataGrant, (11, "word")))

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
