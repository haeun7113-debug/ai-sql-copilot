"""Future H200 inference settings. Mock endpoints do not use these."""
import os

def inference_base_url() -> str:
    return os.getenv("AI_BASE_URL", "")
