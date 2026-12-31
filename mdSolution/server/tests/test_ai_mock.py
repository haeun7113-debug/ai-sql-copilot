import unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from routers.aiChat_router import aiChat_router
from core.security import get_current_user
from repository.models.member import User

class AiChatTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(aiChat_router, prefix="/ai/chat")
        app.dependency_overrides[get_current_user] = lambda: User(id=10, auth="D")
        self.client = self.enterContext(TestClient(app))
        self.assist = self.enterContext(patch("routers.aiChat_router.assist", return_value={"answer": "Qwen 응답", "sql": ""}))

    def test_health(self):
        self.assertFalse(self.client.get("/ai/chat/health").json()["sql_execution"])

    def test_query(self):
        r = self.client.post("/ai/chat/query", json={"question":"서울 매출"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["mode"], "qwen")
        self.assertFalse(r.json()["executed"])
        self.assertEqual(r.json()["rows"], [])
        self.assertEqual(r.json()["sql_example"], "")
        self.assertEqual(r.json()["summary"], "Qwen 응답")

    def test_empty_question(self):
        self.assertEqual(self.client.post("/ai/chat/query", json={"question":""}).status_code, 422)
