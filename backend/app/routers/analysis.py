from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/analysis", tags=["analysis"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="analysis: not implemented")
