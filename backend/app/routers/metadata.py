from fastapi import APIRouter, HTTPException
router = APIRouter(prefix="/metadata", tags=["metadata"])

@router.get("/status")
def status():
    raise HTTPException(status_code=501, detail="metadata: not implemented")
