import importlib.util
from functools import lru_cache
from pathlib import Path
from fastapi import HTTPException
from services.word_search import inference_module, qwen_client
from services.dictionary_search import dictionary_question, lookup, lookup_answer
from services.copilot_routing import handoff, lookup_question, is_followup


@lru_cache(maxsize=1)
def copilot_module():
    path = Path(__file__).resolve().parents[2] / "ai" / "copilot" / "inference.py"
    spec = importlib.util.spec_from_file_location("copilot_inference", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def assist(request, *, db=None, allow_dictionary=False):
    guidance = handoff(request, allow_dictionary)
    if guidance:
        return guidance
    search_question = lookup_question(request)
    # Registered facts are rendered from the database, never invented by the model.
    if (db is not None and allow_dictionary and
            (request.task == "forbidden" or
             (request.task in ("chat", "word", "term") and not request.context and dictionary_question(search_question)))):
        forbidden_search = request.task == "forbidden" or any(word in request.question for word in ("금칙어", "금지어"))
        sources = lookup(db, search_question, forbidden_only=forbidden_search)
        # A follow-up can ask for explanation, not just another identical result.
        # Retrieve fresh facts; previous assistant text is never a source of truth.
        if request.history and is_followup(request.question) and search_question != request.question and not forbidden_search:
            request = request.model_copy(update={"context": lookup_answer(sources)[:12000]})
        else:
            return dict(task=request.task, mode="dictionary", model="등록 사전",
                        answer=lookup_answer(sources), sql="")
    if (not request.context and request.task in ("word", "term", "schema", "erd")
            and (any(word in request.question for word in ("현재", "이 단어", "선택", "입력한", "이 테이블", "검색 결과"))
                 or (not request.history and is_followup(request.question)))):
        return dict(task=request.task, mode="dictionary", model="참고 정보 확인",
                    answer="현재 화면의 정보가 전달되지 않았습니다. 설명할 항목의 논리명이나 물리명, 필요한 업무 정의를 질문에 적어주세요. 개인정보는 입력하지 마세요.", sql="")
    module = copilot_module()
    transport = inference_module()
    try:
        result = module.infer(qwen_client().complete_json, request.task,
                              request.question, request.context,
                              **({"history": [turn.model_dump() for turn in request.history]} if request.history else {}))
        return dict(task=request.task, **result)
    except transport.WordSearchUnavailable as exc:
        raise HTTPException(503, str(exc)) from None
    except module.InvalidCopilotResponse:
        raise HTTPException(502, "AI 응답 형식이 올바르지 않습니다. 질문을 구체화해 다시 요청해주세요.") from None
    except (OSError, UnicodeError):
        raise HTTPException(503, "Qwen 연결 설정을 확인해주세요.") from None
