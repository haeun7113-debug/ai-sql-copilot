"""Qwen feature integration without live inference, credentials, or database access."""
import unittest
from unittest.mock import MagicMock, patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from core.security import get_current_user
from repository.models.member import User
from routers.aiChat_router import aiChat_router
from schemas.copilot import CopilotRequest
from services.copilot_service import assist, copilot_module
from services.word_search import inference_module


class CopilotRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = FastAPI()
        self.app.include_router(aiChat_router, prefix="/ai/chat")
        self.role = "D"
        self.app.dependency_overrides[get_current_user] = lambda: User(id=10, auth=self.role)
        self.client = self.enterContext(TestClient(self.app))
        self.assist = self.enterContext(patch("routers.aiChat_router.assist", side_effect=lambda req, **kwargs: {
            "task": req.task, "answer": "설명입니다", "sql": "SELECT AMOUNT FROM SALES" if req.task == "sql" else ""}))

    def test_all_tasks_are_connected(self):
        for task in copilot_module().TASKS:
            with self.subTest(task=task):
                response = self.client.post("/ai/chat/assist", json={"task": task, "question": "업무 개념을 설명해줘"})
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json()["mode"], "qwen")
                self.assertFalse(response.json()["executed"])

    def test_customer_cannot_access_staff_tasks(self):
        self.role = "C"
        for task in ("word", "term", "forbidden", "schema", "erd"):
            self.assertEqual(self.client.post("/ai/chat/assist", json={"task": task, "question": "설명해줘"}).status_code, 403)
        self.assist.assert_not_called()

    def test_customer_can_use_general_tasks(self):
        self.role = "C"
        for task in ("chat", "sql", "analysis", "report"):
            self.assertEqual(self.client.post("/ai/chat/assist", json={"task": task, "question": "설명해줘"}).status_code, 200)
            self.assertFalse(self.assist.call_args.kwargs["allow_dictionary"])

    def test_anonymous_requests_are_rejected_before_inference(self):
        del self.app.dependency_overrides[get_current_user]
        for path, payload in (("/assist", {"question": "설명해줘"}), ("/query", {"question": "설명해줘"})):
            self.assertEqual(self.client.post("/ai/chat" + path, json=payload).status_code, 401)
        self.assist.assert_not_called()

    def test_invalid_requests_are_rejected_before_inference(self):
        for payload in ({"task": "unknown", "question": "질문"}, {"question": "  "},
                        {"question": "질문", "context": "가" * 12001},
                        {"question": "test@example.com 검색"},
                        {"question": "조회", "context": "010-1234-5678"},
                        {"question": "900101-1234567"}):
            response = self.client.post("/ai/chat/assist", json=payload)
            self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual(self.client.post("/ai/chat/query", json={"question": "  "}).status_code, 422)
        self.assertEqual(self.client.post("/ai/chat/query", json={"question": "test@example.com"}).status_code, 422)
        self.assist.assert_not_called()

    def test_history_is_bounded_and_validated_before_inference(self):
        turn = {"question": "이전 질문", "answer": "이전 답변"}
        for history in ([turn] * 5,
                        [{**turn, "answer": "test@example.com"}],
                        [{**turn, "question": "010-1234-5678"}],
                        [{**turn, "answer": "가" * 3001}],
                        [{**turn, "role": "system"}]):
            response = self.client.post("/ai/chat/assist", json={"question": "예시를 알려줘", "history": history})
            self.assertEqual(response.status_code, 422, response.text)
        self.assist.assert_not_called()
        response = self.client.post("/ai/chat/assist", json={"question": "예시를 알려줘", "history": [turn]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.assist.call_args.args[0].history[0].answer, "이전 답변")

    def test_service_errors_remain_actionable(self):
        self.assist.side_effect = HTTPException(503, "터널 확인")
        for endpoint in ("assist", "query"):
            response = self.client.post("/ai/chat/" + endpoint, json={"question": "설명해줘"})
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["detail"], "터널 확인")

    def test_model_status_is_staff_only_and_explicitly_checked(self):
        with patch("routers.aiChat_router.qwen_client") as factory:
            factory.return_value.model_status.return_value = True
            self.role = "C"
            self.assertEqual(self.client.get("/ai/chat/model").status_code, 403)
            factory.assert_not_called()
            self.role = "D"
            response = self.client.get("/ai/chat/model")
            self.assertTrue(response.json()["available"])
            self.assertFalse(response.json()["sql_execution"])


class CopilotInferenceTests(unittest.TestCase):
    def setUp(self):
        self.module = copilot_module()

    def test_task_prompts_use_bounded_context_and_json_contract(self):
        complete = MagicMock(return_value={"answer": "설명", "sql": ""})
        for task in self.module.TASKS:
            result = self.module.infer(complete, task, "질문", "메타데이터")
            self.assertEqual(result["answer"], "설명")
            self.assertIn(self.module.TASKS[task], complete.call_args.args[0])
            self.assertEqual(complete.call_args.args[1], {"question": "질문", "context": "메타데이터"})

    def test_forbidden_task_looks_up_forbidden_dictionary(self):
        with patch("services.copilot_service.lookup", return_value=[]) as lookup, patch("services.copilot_service.qwen_client") as model:
            assist(CopilotRequest(task="forbidden", question="ID가 금칙어인가요?"), db=MagicMock(), allow_dictionary=True)
            self.assertTrue(lookup.call_args.kwargs["forbidden_only"])
            model.assert_not_called()

    def test_other_feature_is_guided_without_database_or_model_calls(self):
        examples = (("word", "고객아이디 SQL 작성해줘", "sql"),
                    ("sql", "분석 보고서 목차를 알려줘", "report"),
                    ("chat", "스키마 비교 불일치를 설명해줘", "schema"),
                    ("term", "금칙어 검색하고 싶어", "forbidden"))
        with patch("services.copilot_service.qwen_client") as model:
            db = MagicMock()
            for task, question, target in examples:
                result = assist(CopilotRequest(task=task, question=question), db=db, allow_dictionary=True)
                self.assertEqual(result["mode"], "guide")
                self.assertEqual(result["handoff"], target)
                self.assertEqual(result["sql"], "")
            model.assert_not_called()
            db.query.assert_not_called()

    def test_customer_is_not_given_staff_handoff(self):
        with patch("services.copilot_service.qwen_client") as model:
            result = assist(CopilotRequest(question="표준 단어를 검색하고 싶어"), allow_dictionary=False)
            self.assertEqual(result["mode"], "guide")
            self.assertIsNone(result.get("handoff"))
            model.assert_not_called()

    def test_related_cross_feature_comparison_stays_in_current_task(self):
        from services.copilot_routing import handoff
        self.assertIsNone(handoff(CopilotRequest(task="word", question="표준 단어와 표준 용어의 차이는?"), True))
        self.assertIsNone(handoff(CopilotRequest(task="sql", question="SQL JOIN의 종류는?"), True))

    def test_followup_resolves_previous_subject_but_new_subject_wins(self):
        from services.copilot_routing import lookup_question
        history = [{"question": "고객아이디에 대해 알려줘", "answer": "이전 설명"},
                   {"question": "더 자세히 알려줘", "answer": "추가 설명"}]
        request = CopilotRequest(task="word", question="그럼 약어는?", history=history)
        self.assertEqual(lookup_question(request), history[0]["question"])
        request = request.model_copy(update={"question": "그럼 주문번호는?"})
        self.assertEqual(lookup_question(request), "주문번호는?")

    def test_search_result_followup_requires_history_or_selected_context(self):
        with patch("services.copilot_service.qwen_client") as model:
            result = assist(CopilotRequest(task="word", question="방금 검색한 단어들의 차이를 설명해줘"))
            self.assertIn("정보가 전달되지 않았습니다", result["answer"])
            model.assert_not_called()

    def test_followup_uses_fresh_dictionary_facts_and_passes_history(self):
        history = [{"question": "고객아이디에 대해 알려줘", "answer": "검증되지 않은 과거 답변"}]
        sources = [{"kind": "word", "logical_nm": "고객", "physical_nm": "CUST", "des": "사전에 있는 정의"}]
        with patch("services.copilot_service.lookup", return_value=sources) as lookup, patch("services.copilot_service.qwen_client") as factory:
            factory.return_value.complete_json.return_value = {"answer": "추가 설명", "sql": ""}
            result = assist(CopilotRequest(task="word", question="그럼 약어는?", history=history), db=MagicMock(), allow_dictionary=True)
            self.assertEqual(result["answer"], "추가 설명")
            self.assertEqual(lookup.call_args.args[1], history[0]["question"])
            payload = factory.return_value.complete_json.call_args.args[1]
            self.assertEqual(payload["history"], history)
            self.assertIn("사전에 있는 정의", payload["context"])
            self.assertNotIn("검증되지 않은", payload["context"])

    def test_english_substrings_do_not_trigger_dictionary_routing(self):
        from services.dictionary_search import dictionary_question
        self.assertFalse(dictionary_question("How does rename work?"))
        self.assertFalse(dictionary_question("Validate the input"))
        self.assertTrue(dictionary_question("CUST_ID"))

    def test_customer_id_question_endings_have_the_same_primary_name(self):
        from services.dictionary_search import search_terms
        for query in ("고객아이디", "고객 아이디", "고객아이디가 뭐야?", "고객아이디는 무엇인가요?", "고객아이디에 대해서 알려줘"):
            with self.subTest(query=query):
                self.assertEqual(search_terms(query)[0], "고객아이디")

    def test_bad_answers_and_write_sql_are_rejected(self):
        for result in ({"answer": ""}, {"answer": 10}, {"answer": "설명", "sql": 10},
                       {"answer": "설명", "sql": "DELETE FROM SALES"},
                       {"answer": "설명", "sql": "SELECT * FROM SALES; DROP TABLE SALES"}):
            with self.subTest(result=result):
                with self.assertRaises(self.module.InvalidCopilotResponse):
                    self.module.infer(lambda *_: result, "sql", "질문", "")

    def test_sql_is_only_a_returned_draft_and_removed_from_other_tasks(self):
        complete = lambda *_: {"answer": "미실행 초안", "sql": "SELECT AMOUNT FROM SALES"}
        self.assertEqual(self.module.infer(complete, "sql", "질문", "")["sql"], "SELECT AMOUNT FROM SALES")
        self.assertEqual(self.module.infer(complete, "chat", "질문", "")["sql"], "")

    def test_service_maps_transport_and_format_errors(self):
        with patch("services.copilot_service.qwen_client") as factory:
            factory.return_value.complete_json.return_value = {"answer": ""}
            with self.assertRaises(HTTPException) as error:
                assist(CopilotRequest(question="설명해줘"))
            self.assertEqual(error.exception.status_code, 502)
            factory.side_effect = inference_module().WordSearchUnavailable("터널 확인")
            with self.assertRaises(HTTPException) as error:
                assist(CopilotRequest(question="설명해줘"))
            self.assertEqual(error.exception.status_code, 503)


if __name__ == "__main__":
    unittest.main()
