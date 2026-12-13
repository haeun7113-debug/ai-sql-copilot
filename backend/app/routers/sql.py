from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/sql", tags=["sql"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="sql: not implemented")
