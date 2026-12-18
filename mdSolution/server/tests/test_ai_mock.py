import unittest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from routers.aiChat_router import aiChat_router

class AiMockTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(aiChat_router, prefix="/ai/chat")
        self.client = TestClient(app)

    def test_health(self):
        self.assertFalse(self.client.get("/ai/chat/health").json()["sql_execution"])

    def test_query(self):
        r = self.client.post("/ai/chat/query", json={"question":"서울 매출"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["mode"], "mock")
        self.assertFalse(r.json()["executed"])

    def test_empty_question(self):
        self.assertEqual(self.client.post("/ai/chat/query", json={"question":""}).status_code, 422)
