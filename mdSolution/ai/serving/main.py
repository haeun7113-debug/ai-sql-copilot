"""H200 서버 추론 진입점 자리. 실제 모델 제공 API는 추후 구현."""
from fastapi import FastAPI, HTTPException

app = FastAPI(title="mdSolution AI serving (planned)")

@app.get("/health")
def health():
    return {"ready": False, "mode": "planned"}

@app.post("/predict/{model_id}")
def predict(model_id: str, payload: dict):
    raise HTTPException(status_code=501, detail="추론 미구현")
