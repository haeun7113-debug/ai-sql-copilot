import sys
from pathlib import Path
root = Path(__file__).resolve().parent
sys.path[:0] = [str(root / "backend"), str(root)]
if __name__ == "__main__":
    import pytest
    raise SystemExit(pytest.main([str(root / "backend/tests"), "-q"]))
