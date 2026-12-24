from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.term_router import term_router
from core.lifespan import lifespan
from routers.notice_router import notice_router
from routers.free_board_router import free_board_router
from routers.forbiddenWord_router import forbiddenWord_router
from routers.word_router import word_router
from routers.schemaInfo_router import schemaInfo_router
from routers.commonCode_router import common_router
from core.security import get_current_user, require_developer
from routers.member_router import admin_users_router, auth_router

app = FastAPI(lifespan=lifespan, title="Board & User Project", version="1.0.0")

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 어떤 출처의 요청을 허용할 것인가?
    allow_credentials=True,  # 쿠키나 인증정보를 포함한 요청을 허용할 것인가?
    allow_methods=["*"],  # 어떤 메소드를 허용할 것인가? (post, get, put, patch, delete)
    allow_headers=["*"],  # 요청에서 사용할 수 있는 헤더정보
)

# router 설정 - 개별 라우터 생성 후 포함
authenticated = [Depends(get_current_user)]
developers = [Depends(require_developer)]
app.include_router(auth_router)
app.include_router(admin_users_router)
app.include_router(notice_router, prefix="/notices", dependencies=authenticated)
app.include_router(free_board_router, prefix="/dict/free-boards", dependencies=authenticated)
app.include_router(forbiddenWord_router, prefix="/dict/forbiddenWord", dependencies=developers)
app.include_router(word_router, prefix="/dict/words", dependencies=developers)
app.include_router(common_router, prefix="/dict/commonCode", dependencies=developers)
app.include_router(schemaInfo_router, prefix="/schemaInfo", dependencies=developers)
app.include_router(term_router, prefix="/dict/terms", dependencies=developers)

# AI Copilot 신규 라우터 (기존 라우터는 변경하지 않음)
from routers.aiChat_router import aiChat_router
from routers.retrieval_router import retrieval_router
from routers.sql_router import sql_router
from routers.analysis_router import analysis_router
from routers.report_router import report_router
from routers.file_router import file_router

app.include_router(aiChat_router, prefix="/ai/chat", dependencies=authenticated)
app.include_router(retrieval_router, prefix="/ai/retrieval", dependencies=authenticated)
app.include_router(sql_router, prefix="/ai/sql", dependencies=authenticated)
app.include_router(analysis_router, prefix="/ai/analysis", dependencies=authenticated)
app.include_router(report_router, prefix="/ai/reports", dependencies=authenticated)
app.include_router(file_router)
