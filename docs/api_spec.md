# API 초안
기존 API 경로는 유지한다.
- GET /ai/chat/health: Mock 상태.
- POST /ai/chat/query: {"question":"서울 매출"} → 고정 예시; 실제 SQL 실행/AI 호출 없음.
- GET /ai/{retrieval,sql,analysis,reports}/status: 501 미구현.
- 향후 H200 추론 API: POST /predict/{model_id} (현재 501).
- 모델 호출의 요청 ID, 사용자 권한 범위, 스키마 버전, 입력/출력 구조 및 오류 형식을 팀에서 확정한다.
