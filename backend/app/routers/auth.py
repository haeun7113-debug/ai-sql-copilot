from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/auth", tags=["auth"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="auth: not implemented")
