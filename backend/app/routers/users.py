from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/users", tags=["users"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="users: not implemented")
