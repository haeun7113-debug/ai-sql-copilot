from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/retrieval", tags=["retrieval"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="retrieval: not implemented")
