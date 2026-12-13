from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/admin", tags=["admin"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="admin: not implemented")
