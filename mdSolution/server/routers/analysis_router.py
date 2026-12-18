from fastapi import APIRouter, HTTPException
analysis_router = APIRouter(tags=["analysis (planned)"])

@analysis_router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="아직 구현되지 않은 기능입니다.")
