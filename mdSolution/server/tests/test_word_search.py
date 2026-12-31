"""AI search checks with local SQLite and a fake model; no live DB/model access."""
import json
import unittest
from unittest.mock import MagicMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import MetaData, create_engine, insert
from sqlalchemy.orm import Session

from core.security import get_current_user
from repository.database import get_db
from repository.models.member import User
from repository.models.word import Word
from routers.word_router import word_router
from services.word_search import inference_module, search_words


class WordSearchTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        metadata = MetaData()
        table = Word.__table__.to_metadata(metadata)
        table.c.id.server_default = None
        metadata.create_all(self.engine)
        with self.engine.begin() as connection:
            connection.execute(insert(table), [
                dict(id=1, logical_nm="고객", physical_nm="CUST", data_type="VARCHAR2", domain_yn="N", des="서비스 이용 주체"),
                dict(id=2, logical_nm="번호", physical_nm="NUM", data_type="NUMBER", domain_yn="Y", des="항목을 구분하는 번호"),
                dict(id=3, logical_nm="금액", physical_nm="AMT", data_type="NUMBER", domain_yn="Y", des="거래 금액"),
            ])
        self.client = MagicMock()
        self.client.keywords.return_value = ["고객", "번호"]
        self.client.rank.return_value = [dict(id=1, reason="고객 개념"), dict(id=2, reason="구분 번호")]
        self.enterContext(patch("services.word_search.qwen_client", return_value=self.client))

    def search(self, query="고객을 구분하는 번호"):
        with Session(self.engine) as db:
            return search_words(db, query)

    def test_semantic_candidates_use_registered_metadata(self):
        result = self.search()
        self.assertEqual({item["id"] for item in result["items"]}, {1, 2})
        candidates = self.client.rank.call_args.args[1]
        self.assertEqual({item["id"] for item in candidates}, {1, 2})
        self.assertEqual(set(candidates[0]), {"id", "logical_nm", "physical_nm", "des"})

    def test_invented_and_duplicate_ids_are_removed(self):
        self.client.rank.return_value = [dict(id=999, reason="가짜"), dict(id=1, reason="관련"), dict(id=1, reason="중복")]
        result = self.search()["items"]
        self.assertEqual(len({item["id"] for item in result}), len(result))
        self.assertNotIn(999, [item["id"] for item in result])

    def test_empty_candidates_do_not_call_rank(self):
        self.client.keywords.return_value = ["배송"]
        self.assertEqual(self.search("배송")["items"], [])
        self.client.rank.assert_not_called()

    def test_rejected_query_does_not_query_database(self):
        self.client.keywords.return_value = []
        db = MagicMock()
        self.assertEqual(search_words(db, "개인정보 조회")["candidate_count"], 0)
        db.query.assert_not_called()

    def test_candidates_are_bounded_and_report_truncation(self):
        with patch("services.word_search.CANDIDATE_LIMIT", 1):
            result = self.search()
        self.assertTrue(result["truncated"])
        self.assertEqual(result["candidate_count"], 1)
        self.assertEqual(len(self.client.rank.call_args.args[1]), 1)

    def test_model_connection_failure_keeps_dictionary_search_available(self):
        self.client.keywords.side_effect = inference_module().WordSearchUnavailable("연결 오류")
        result = self.search()
        self.assertTrue(result["items"])
        self.assertTrue(result["notice"])

    def test_customer_id_compound_and_aliases_find_component_words(self):
        with self.engine.begin() as connection:
            connection.execute(insert(Word.__table__), dict(id=4, logical_nm="식별자", physical_nm="ID", data_type="VARCHAR2", domain_yn="Y", des="개체를 구별하는 값"))
        self.client.keywords.return_value = ["고객아이디"]
        self.client.rank.return_value = []
        result = self.search("고객아이디에 대해서 알려줘")
        self.assertEqual({item["id"] for item in result["items"]}, {1, 4})

    def test_exact_match_is_kept_before_candidate_cutoff(self):
        with self.engine.begin() as connection:
            rows = [dict(id=10+i, logical_nm="업무", physical_nm="AUX"+chr(65+i//26)+chr(65+i%26), data_type="NUMBER", domain_yn="N", des="정산 관련 보조 항목") for i in range(41)]
            rows.append(dict(id=100, logical_nm="정산", physical_nm="SETTLE", data_type="NUMBER", domain_yn="N", des="금액 정산"))
            connection.execute(insert(Word.__table__), rows)
        self.client.keywords.return_value = ["정산"]
        self.client.rank.return_value = []
        result = self.search("정산")
        self.assertTrue(result["truncated"])
        self.assertEqual(result["items"][0]["id"], 100)

    def test_broken_rank_does_not_hide_registered_words(self):
        self.client.rank.side_effect = inference_module().WordSearchUnavailable("잘못된 응답")
        result = self.search("고객")
        self.assertEqual(result["items"][0]["id"], 1)
        self.assertTrue(result["notice"])

    def test_short_id_token_does_not_match_valid_or_paid(self):
        with self.engine.begin() as connection:
            connection.execute(insert(Word.__table__), [
                dict(id=4, logical_nm="식별자", physical_nm="ID", data_type="VARCHAR2", domain_yn="Y", des="개체 구분 값"),
                dict(id=5, logical_nm="유효", physical_nm="VALID", data_type="VARCHAR2", domain_yn="N", des="valid value"),
                dict(id=6, logical_nm="지불", physical_nm="PAID", data_type="VARCHAR2", domain_yn="N", des="paid status"),
            ])
        self.client.keywords.return_value = ["ID"]
        self.client.rank.return_value = []
        self.assertEqual([item["id"] for item in self.search("ID")["items"]], [4])

    def test_model_expansion_cannot_replace_direct_dictionary_match(self):
        self.client.keywords.return_value = ["금액", "AMT"]
        self.client.rank.return_value = [dict(id=3, reason="무관한 추천")]
        self.assertEqual([item["id"] for item in self.search("고객")["items"]], [1])

    def test_model_ranking_cannot_reorder_dictionary_relevance(self):
        with self.engine.begin() as connection:
            connection.execute(insert(Word.__table__), dict(id=4, logical_nm="고객분류", physical_nm="CATEGORY", data_type="VARCHAR2", domain_yn="N", des="고객 분류"))
        self.client.rank.return_value = [dict(id=4, reason="역순 추천"), dict(id=1, reason="고객 개념")]
        self.assertEqual([item["id"] for item in self.search("고객")["items"]], [1, 4])

    def test_customer_id_chat_uses_registered_term_without_model(self):
        from repository.models.term import Term
        from schemas.copilot import CopilotRequest
        from services.copilot_service import assist
        from services.term import select_terms
        metadata = MetaData()
        table = Term.__table__.to_metadata(metadata)
        table.c.id.server_default = None
        table.create(self.engine)
        with self.engine.begin() as connection:
            connection.execute(insert(table), dict(id=1, term_nm="고객_아이디", term_phy_nm="CUST_ID", data_type="VARCHAR2", data_size=20, term_desc="고객을 구별하는 표준 식별자"))
        with Session(self.engine) as db, patch("services.copilot_service.qwen_client") as model:
            for query in ("고객아이디에 대해서 알려줘", "고객 아이디", "CUST_ID"):
                result = assist(CopilotRequest(question=query), db=db, allow_dictionary=True)
                self.assertEqual(result["mode"], "dictionary")
                self.assertIn("CUST_ID", result["answer"])
                self.assertIn("고객을 구별하는 표준 식별자", result["answer"])
            model.assert_not_called()
            self.assertEqual(select_terms(db, 1, 10, "", "고객아이디")["total"], 1)

    def test_missing_context_prompts_for_reference_instead_of_guessing(self):
        from schemas.copilot import CopilotRequest
        from services.copilot_service import assist
        with patch("services.copilot_service.qwen_client") as model:
            result = assist(CopilotRequest(task="schema", question="현재 불일치를 설명해줘"))
            self.assertIn("정보가 전달되지", result["answer"])
            model.assert_not_called()


class WordSearchRouteTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(word_router, prefix="/dict/words")
        self.role = "D"
        app.dependency_overrides[get_current_user] = lambda: User(id=10, auth=self.role)
        app.dependency_overrides[get_db] = lambda: MagicMock()
        self.app = app
        self.client = self.enterContext(TestClient(app))
        self.search = self.enterContext(patch("routers.word_router.search_words", return_value=dict(
            items=[], message="결과 없음", candidate_count=0, truncated=False)))

    def test_developer_and_master_can_search(self):
        for role in ("D", "M"):
            self.role = role
            self.assertEqual(self.client.post("/dict/words/ai-search", json={"query": "고객 번호"}).status_code, 200)

    def test_regular_user_cannot_search(self):
        self.role = "C"
        self.assertEqual(self.client.post("/dict/words/ai-search", json={"query": "고객 번호"}).status_code, 403)
        self.search.assert_not_called()

    def test_unauthenticated_request_cannot_search(self):
        del self.app.dependency_overrides[get_current_user]
        self.assertEqual(self.client.post("/dict/words/ai-search", json={"query": "고객 번호"}).status_code, 401)
        self.search.assert_not_called()

    def test_invalid_or_personal_identifiers_are_rejected_before_model(self):
        for query in (" ", "가" * 201, "test@example.com", "010-1234-5678", "900101-1234567"):
            self.assertEqual(self.client.post("/dict/words/ai-search", json={"query": query}).status_code, 422)
        self.search.assert_not_called()


class InferenceTests(unittest.TestCase):
    def setUp(self):
        self.module = inference_module()
        self.client = self.module.QwenWordSearch({"QWEN_BASE_URL": "http://127.0.0.1:8001/v1", "QWEN_API_KEY": "a" * 43})

    def test_only_local_tunnel_is_accepted(self):
        with self.assertRaises(self.module.WordSearchUnavailable):
            self.module.QwenWordSearch({"QWEN_BASE_URL": "https://example.com/v1", "QWEN_API_KEY": "a" * 43})

    def test_invalid_keywords_and_rank_payloads_are_rejected(self):
        for payload in ({"keywords": "고객"}, {"keywords": ["%"]}, {"keywords": [1]}):
            with patch.object(self.client, "_complete", return_value=payload):
                with self.assertRaises(self.module.WordSearchUnavailable):
                    self.client.keywords("고객")
        for payload in ({"items": [{"id": True, "reason": "설명"}]}, {"items": [{"id": 1, "reason": ""}]}):
            with patch.object(self.client, "_complete", return_value=payload):
                with self.assertRaises(self.module.WordSearchUnavailable):
                    self.client.rank("고객", [])

    def test_chat_response_and_bad_json(self):
        opener = MagicMock()
        response = opener.open.return_value.__enter__.return_value
        with patch.object(self.module, "build_opener", return_value=opener):
            response.read.return_value = json.dumps({"model": "shared-qwen4", "choices": [{"message": {"content": '{"keywords":["고객"]}'}}]}).encode()
            self.assertEqual(self.client.keywords("고객"), ["고객"])
            payload = json.loads(opener.open.call_args.args[0].data)
            self.assertEqual(payload["max_tokens"], 2048)
            response.read.return_value = b"not json"
            with self.assertRaises(self.module.WordSearchUnavailable):
                self.client.keywords("고객")

    def test_keyword_normalization_accepts_compounds_single_characters_and_aliases(self):
        with patch.object(self.client, "_complete", return_value={"keywords": ["수", "고객 번호", " ID ", "Y/N", "%", None]}):
            self.assertEqual(self.client.keywords("질문"), ["수", "고객", "번호", "ID", "Y", "N"])

    def test_wrapped_json_and_truncated_responses(self):
        opener = MagicMock()
        response = opener.open.return_value.__enter__.return_value
        with patch.object(self.module, "build_opener", return_value=opener):
            for content in ('```\n{"keywords":["ID"]}\n```', '<think></think>\n```json\n{"keywords":["ID"]}\n```'):
                response.read.return_value = json.dumps({"model": "shared-qwen4", "choices": [{"message": {"content": content}}]}).encode()
                self.assertEqual(self.client.keywords("질문"), ["ID"])
            response.read.return_value = json.dumps({"model": "shared-qwen4", "choices": [{"finish_reason": "length", "message": {"content": "{}"}}]}).encode()
            with self.assertRaisesRegex(self.module.WordSearchUnavailable, "길이 제한"):
                self.client.keywords("질문")

    def test_http_request_rejection_is_distinct_from_connection_failure(self):
        from urllib.error import HTTPError
        opener = MagicMock()
        opener.open.side_effect = HTTPError("http://127.0.0.1:8001/v1/chat/completions", 400, "Bad Request", {}, None)
        with patch.object(self.module, "build_opener", return_value=opener):
            with self.assertRaisesRegex(self.module.WordSearchUnavailable, "요청 형식"):
                self.client.keywords("고객")


if __name__ == "__main__":
    unittest.main()
