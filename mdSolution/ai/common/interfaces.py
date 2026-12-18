from typing import Protocol

class InferenceModel(Protocol):
    def predict(self, payload: dict) -> dict: ...
