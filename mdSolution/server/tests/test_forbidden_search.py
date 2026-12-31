"""Search-only Qwen integration with synthetic SQLite metadata and a fake model."""
import unittest
from unittest.mock import MagicMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import MetaData, create_engine, insert
from sqlalchemy.orm import Session

from core.security import get_current_user
from repository.database import get_db
from repository.models.member import User
from repository.models.forbiddenWord_model import ForbiddenWord
from routers.forbiddenWord_router import forbiddenWord_router
from services.forbidden_search import search_forbidden
from services.word_search import inference_module


class ForbiddenSearchTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        metadata = MetaData()
        table = ForbiddenWord.__table__.to_metadata(metadata)
        table.c.id.server_default = None
        metadata.create_all(self.engine)
        with self.engine.begin() as connection:
            connection.execute(insert(table), [
                dict(id=1, logical_nm="고객아이디", physical_nm="CUSTOMER_ID", des="가상의 등록 금칙어 정의"),
                dict(id=2, logical_nm="검증", physical_nm="VALID", des="다른 가상 금칙어"),
            ])
        self.model = MagicMock()
        self.model.keywords.return_value = ["고객아이디", "CUSTOMER", "ID"]
        self.enterContext(patch("services.forbidden_search.qwen_client", return_value=self.model))

    def test_semantic_search_returns_only_registered_facts_without_writes(self):
        with Session(self.engine) as db:
            result = search_forbidden(db, "이용자를 구분하는 식별 표시")
            self.assertEqual([item["id"] for item in result["items"]], [1])
            self.assertEqual(result["items"][0]["des"], "가상의 등록 금칙어 정의")
            self.assertEqual(db.query(ForbiddenWord).count(), 2)
            self.assertFalse(db.new or db.dirty or db.deleted)
        self.model.rank.assert_not_called()
        self.model.complete_json.assert_not_called()

    def test_original_match_wins_over_unrelated_model_keywords(self):
        self.model.keywords.return_value = ["검증", "VALID"]
        with Session(self.engine) as db:
            self.assertEqual([item["id"] for item in search_forbidden(db, "고객아이디")["items"]], [1])

    def test_no_match_does_not_claim_word_is_allowed(self):
        self.model.keywords.return_value = ["배송"]
        with Session(self.engine) as db:
            result = search_forbidden(db, "배송")
        self.assertEqual(result["items"], [])
        self.assertIn("사용할 수 있는 단어라는 뜻은 아니며", result["message"])

    def test_unavailable_model_falls_back_to_local_dictionary(self):
        self.model.keywords.side_effect = inference_module().WordSearchUnavailable("연결 실패")
        with Session(self.engine) as db:
            result = search_forbidden(db, "고객아이디")
        self.assertEqual(result["items"][0]["id"], 1)
        self.assertIn("일반 사전 검색", result["notice"])

    def test_refused_query_does_not_access_dictionary(self):
        self.model.keywords.return_value = []
        db = MagicMock()
        self.assertEqual(search_forbidden(db, "실제 개인 조회")["items"], [])
        db.query.assert_not_called()


class ForbiddenSearchRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = FastAPI()
        self.app.include_router(forbiddenWord_router, prefix="/dict/forbiddenWord")
        self.role = "D"
        self.app.dependency_overrides[get_current_user] = lambda: User(id=10, auth=self.role)
        self.app.dependency_overrides[get_db] = lambda: MagicMock()
        self.client = self.enterContext(TestClient(self.app))
        self.search = self.enterContext(patch("routers.forbiddenWord_router.search_forbidden", return_value={
            "items": [], "message": "검색 결과", "candidate_count": 0, "truncated": False}))

    def test_staff_can_search_without_master_registration_rights(self):
        for role in ("D", "M"):
            self.role = role
            self.assertEqual(self.client.post("/dict/forbiddenWord/ai-search", json={"query": "고객아이디"}).status_code, 200)
        self.role = "D"
        self.assertEqual(self.client.post("/dict/forbiddenWord", json={}).status_code, 403)
        self.assertEqual(self.client.put("/dict/forbiddenWord/1", json={}).status_code, 403)

    def test_customer_and_anonymous_cannot_search(self):
        self.role = "C"
        self.assertEqual(self.client.post("/dict/forbiddenWord/ai-search", json={"query": "고객아이디"}).status_code, 403)
        del self.app.dependency_overrides[get_current_user]
        self.assertEqual(self.client.post("/dict/forbiddenWord/ai-search", json={"query": "고객아이디"}).status_code, 401)
        self.search.assert_not_called()

    def test_invalid_and_personal_inputs_are_rejected(self):
        for query in (" ", "가" * 201, "test@example.com", "010-1234-5678"):
            self.assertEqual(self.client.post("/dict/forbiddenWord/ai-search", json={"query": query}).status_code, 422)
        self.search.assert_not_called()


if __name__ == "__main__":
    unittest.main()
