from fastapi.testclient import TestClient
from app.main import app

def test_health():
    with TestClient(app) as client:
        assert client.get("/api/health").json()["mode"] == "mock"

def test_pipeline():
    with TestClient(app) as client:
        r = client.post("/api/chat/query", json={"question": "서울 매출"})
        assert r.status_code == 200
        assert r.json()["validation"]["executed"] is False
        assert len(r.json()["rows"]) == 2
        assert client.post("/api/chat/query", json={"question": ""}).status_code == 422
        assert client.get("/api/admin/status").status_code == 501
