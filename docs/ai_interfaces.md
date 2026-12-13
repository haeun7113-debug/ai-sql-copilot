# 초기 AI 인터페이스 (Mock)
| 모듈 | 입력 | 출력 |
|---|---|---|
| intent | question: str | dict |
| embedding | intent: dict | list[str] |
| reranker | intent: dict, candidates: list[str] | list[str] |
| text_to_sql | intent: dict, candidates: list[str] | str |
| sql_repair | sql: str | dict |
| report | rows: list[dict] | str |
실제 구현 전에 schema ID, DB dialect, 권한 범위, 오류 타입, 대화 문맥 및 평가 데이터 형식을 합의한다. 현재 후보는 이름만 사용하고 권한 검사는 구현하지 않는다. SQL 수정 후 반드시 별도 결정론적 검증을 다시 수행해야 한다.
