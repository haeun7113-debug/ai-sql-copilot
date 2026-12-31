from fastapi import APIRouter, Depends, HTTPException
from core.security import CurrentUser, require_developer
from schemas.ai_chat import AiChatRequest, AiChatResponse
from schemas.copilot import CopilotRequest, CopilotResponse
from services.copilot_service import assist
from services.word_search import inference_module, qwen_client
from repository.database import get_db
from sqlalchemy.orm import Session

aiChat_router = APIRouter(tags=["AI Copilot (Qwen)"])

@aiChat_router.get("/health")
def health():
    return {"mode": "qwen", "real_inference": True, "sql_execution": False,
            "model": "shared-qwen4", "connection_checked": False}


@aiChat_router.get("/model", dependencies=[Depends(require_developer)])
def model_status():
    try:
        available = qwen_client().model_status()
        return {"model": "shared-qwen4", "available": available, "sql_execution": False}
    except inference_module().WordSearchUnavailable as exc:
        raise HTTPException(503, str(exc)) from None
    except (OSError, UnicodeError):
        raise HTTPException(503, "Qwen 연결 설정을 확인해주세요.") from None


@aiChat_router.post("/assist", response_model=CopilotResponse)
def task_assist(request: CopilotRequest, user: CurrentUser, db: Session = Depends(get_db)):
    if request.task in ("word", "term", "forbidden", "schema", "erd") and user.auth not in ("M", "D"):
        raise HTTPException(403, "해당 사전·스키마 도우미는 개발자와 마스터만 사용할 수 있습니다.")
    return assist(request, db=db, allow_dictionary=user.auth in ("M", "D"))

@aiChat_router.post("/query", response_model=AiChatResponse)
def query(request: AiChatRequest, user: CurrentUser, db: Session = Depends(get_db)):
    validated = CopilotRequest(question=request.question)
    result = assist(validated, db=db, allow_dictionary=user.auth in ("M", "D"))
    grounded = result.get("mode") == "dictionary"
    return AiChatResponse(mode=result.get("mode", "qwen"), question=validated.question,
                          stages=["질문 분석", "등록 사전 검색" if grounded else "Qwen 답변 생성"],
                          sql_example="", rows=[], summary=result["answer"])
