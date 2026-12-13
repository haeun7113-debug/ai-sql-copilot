from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/reports", tags=["reports"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="reports: not implemented")
