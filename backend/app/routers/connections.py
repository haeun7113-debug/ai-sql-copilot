from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/connections", tags=["connections"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="connections: not implemented")
