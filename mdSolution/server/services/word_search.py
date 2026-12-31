"""Read dictionary metadata with fixed ORM queries; Qwen only selects candidate IDs."""
import importlib.util
import os
from functools import lru_cache
from pathlib import Path

from fastapi import HTTPException
from repository.models.word import Word
from services.dictionary_search import candidates as find_candidates, search_terms

CANDIDATE_LIMIT = 40


@lru_cache(maxsize=1)
def inference_module():
    path = Path(__file__).resolve().parents[2] / "ai" / "word_search" / "inference.py"
    spec = importlib.util.spec_from_file_location("word_search_inference", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def qwen_client():
    # Reuse the existing local test configuration without returning or logging secrets.
    config = {}
    path = Path(__file__).resolve().parents[1] / "qwen" / ".env"
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            name, separator, value = line.partition("=")
            if separator and name.strip() in ("QWEN_API_KEY", "QWEN_BASE_URL"):
                config[name.strip()] = value.strip()
    for name in ("QWEN_API_KEY", "QWEN_BASE_URL"):
        if name in os.environ:
            config[name] = os.environ[name]
    return inference_module().QwenWordSearch(config)


def search_words(db, query):
    module = inference_module()
    notice = ""
    try:
        try:
            client = qwen_client()
            keywords = client.keywords(query)
        except (module.WordSearchUnavailable, OSError, UnicodeError):
            client = None
            keywords = search_terms(query)
            notice = "AI 연결 또는 응답을 확인하지 못해 사전 검색 결과를 표시합니다."
        if not keywords:
            return dict(items=[], message="표준 단어의 업무 개념으로 다시 검색해주세요.",
                        candidate_count=0, truncated=False)
        candidates, truncated = find_candidates(db, Word, query, limit=CANDIDATE_LIMIT)
        if not candidates:
            candidates, truncated = find_candidates(db, Word, query, extra=keywords, limit=CANDIDATE_LIMIT)
        try:
            selected = client.rank(query, candidates) if candidates and client else []
        except module.WordSearchUnavailable:
            selected = []
            notice = "AI 추천 응답을 확인하지 못해 사전 검색 결과를 표시합니다."
        by_id = {word["id"]: word for word in candidates}
        reasons = {}
        for recommendation in selected:
            word_id = recommendation["id"]
            if word_id in by_id and word_id not in reasons:
                reasons[word_id] = recommendation["reason"].strip()
        # The model supplies explanations; registered name relevance controls ordering.
        items = [{**candidate, "reason": reasons.get(candidate["id"],
                  "사전의 이름·약어·설명과 검색어가 일치하는 항목입니다.")}
                 for candidate in candidates[:5]]
        return dict(
            items=items, candidate_count=len(candidates), truncated=truncated, notice=notice,
            message="등록 단어 중 관련 항목을 추천합니다." if items else
                    "관련 등록 단어를 찾지 못했습니다. 다른 표현으로 검색해주세요.",
        )
    except module.WordSearchUnavailable as exc:
        raise HTTPException(503, str(exc)) from None
    except (OSError, UnicodeError):
        raise HTTPException(503, "Qwen 설정 파일을 확인해주세요.") from None
