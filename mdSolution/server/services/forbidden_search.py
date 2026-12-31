"""Qwen extracts search terms; only registered forbidden metadata is returned."""
from repository.models.forbiddenWord_model import ForbiddenWord
from services.dictionary_search import candidates, search_terms
from services.word_search import inference_module, qwen_client


def search_forbidden(db, query):
    module = inference_module()
    notice = ""
    try:
        keywords = qwen_client().keywords(query)
    except (module.WordSearchUnavailable, OSError, UnicodeError):
        keywords = search_terms(query)
        notice = "AI 연결 또는 응답을 확인하지 못해 일반 사전 검색 결과를 표시합니다."
    if not keywords:
        return dict(items=[], candidate_count=0, truncated=False,
                    message="개인정보 대신 찾고 싶은 금칙어의 업무 개념을 입력해주세요.")
    rows, truncated = candidates(db, ForbiddenWord, query, limit=40)
    if not rows:
        rows, truncated = candidates(db, ForbiddenWord, query, extra=keywords, limit=40)
    return dict(items=[{**row, "reason": "등록된 금칙어의 이름·약어·설명과 검색어가 일치합니다."} for row in rows[:5]],
                candidate_count=len(rows), truncated=truncated, notice=notice,
                message="등록된 금칙어 중 관련 검색 결과입니다." if rows else
                "관련 금칙어를 찾지 못했습니다. 사용할 수 있는 단어라는 뜻은 아니며, 다른 이름이나 약어로 다시 검색해주세요.")
