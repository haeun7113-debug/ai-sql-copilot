"""Shared inference contract: see docs/ai_interfaces.md."""
from typing import Protocol
class IntentModel(Protocol):
    def __call__(self, question: str) -> dict: ...
