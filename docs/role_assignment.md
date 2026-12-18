# 6인 역할 분배 제안

| 담당 | 모듈 | 모델 후보 | 기능 |
|---|---|---|---|
| 1 | embedding | BGE-M3 | 스키마 임베딩/RAG |
| 2 | intent | Qwen3-4B-Instruct-2507 | 질문 및 문맥 |
| 3 | reranker | BGE-Reranker-v2-M3 | 재순위화 |
| 4 | text_to_sql | Qwen2.5-Coder-7B-Instruct | SQL 생성 |
| 5 | sql_repair | Qwen2.5-Coder-7B-Instruct | SQL 오류 수정 |
| 6 | analysis_report | Qwen3-4B-Instruct-2507 | 데이터 분석 및 보고서 |

분석과 보고서는 6번 담당 모델을 공유하는 제안이다. 기능 7·8을 동일 인원이 맡는다면 팀 협의 후 책임을 조정한다.
