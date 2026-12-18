from fastapi import APIRouter, HTTPException
retrieval_router = APIRouter(tags=["retrieval (planned)"])

@retrieval_router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="아직 구현되지 않은 기능입니다.")
