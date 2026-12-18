"""Shared pipeline contract. Mock response only; never execute generated SQL."""
from schemas.ai_chat import AiChatResponse

def run_mock(question: str) -> AiChatResponse:
    return AiChatResponse(
        question=question,
        stages=["질문 분석", "스키마 검색", "재순위화", "SQL 생성", "SQL 검증", "데이터 분석"],
        sql_example="SELECT BRANCH_NAME, SALES_AMOUNT FROM DEMO_SALES",
        rows=[{"branch": "강남", "sales": 8500}, {"branch": "잠실", "sales": 7200}],
        summary="가상의 고정 예시입니다. 실제 Oracle 조회 또는 AI 추론은 수행하지 않았습니다.",
    )
