import sys
from pathlib import Path
root = Path(__file__).resolve().parent
sys.path[:0] = [str(root / "backend"), str(root)]
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True, reload_dirs=[str(root / "backend"), str(root / "ai")])
