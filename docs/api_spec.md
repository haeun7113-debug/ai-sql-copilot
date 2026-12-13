# API
- GET /api/health: mock 서버 상태
- POST /api/chat/query: {"question":"서울 매출"} → ChatResponse (고정 예시)
- GET /api/{auth,users,connections,metadata,retrieval,sql,analysis,reports,admin}/status: 501 구현 예정
- Swagger: /docs
인증/실제 DB 실행은 비활성 상태이다. 외부에 배포하지 않는다.
