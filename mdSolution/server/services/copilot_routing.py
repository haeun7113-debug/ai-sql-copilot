"""Conservative feature routing; no model supplied URLs or permission changes."""
import re
from services.dictionary_search import dictionary_question

LABELS = {"word": "표준 단어", "term": "표준 용어", "forbidden": "금칙어 검색",
          "schema": "스키마 비교", "erd": "ERD", "sql": "SQL 도우미",
          "analysis": "데이터 분석", "report": "보고서"}
STAFF_TASKS = {"word", "term", "forbidden", "schema", "erd"}


def destination(question):
    # Explicit task names only. Ambiguous domain questions stay in the current task.
    for task, pattern in (
        ("report", r"보고서|리포트"),
        ("sql", r"\bSQL\b|\bSELECT\b|쿼리(?:를|문| 작성| 수정| 설명)"),
        ("erd", r"\bERD\b|테이블\s*관계"),
        ("schema", r"스키마|컬럼\s*비교"),
        ("analysis", r"데이터\s*분석|결측(?:치|값)|상관관계|집계\s*통계"),
        ("forbidden", r"금칙어|금지어"),
        ("term", r"표준\s*용어|용어\s*조합"),
        ("word", r"표준\s*단어"),
    ):
        if re.search(pattern, question, re.I):
            return task
    return None


def handoff(request, allow_dictionary):
    target = destination(request.question)
    # Cross-feature comparisons are related questions, not requests to change task.
    if not target or target == request.task or re.search(r"차이|차이점", request.question):
        return None
    if target in STAFF_TASKS and not allow_dictionary:
        return dict(task=request.task, mode="guide", model="업무 안내", sql="",
                    answer="이 질문은 사전·스키마 기능에 해당합니다. 해당 기능은 개발자와 마스터 계정에서 이용할 수 있습니다.")
    if target == "forbidden":
        return dict(task=request.task, mode="guide", model="업무 안내", sql="", handoff=target,
                    answer="금칙어 검색 화면에서 AI 검색이나 일반 검색으로 등록된 정의를 확인할 수 있어요. 가져온 질문을 확인하고 검색해주세요. 등록과 수정은 마스터만 할 수 있습니다.")
    return dict(task=request.task, mode="guide", model="업무 안내", sql="", handoff=target,
                answer=f"이 질문은 {LABELS[target]} 화면에서 이어갈 수 있어요. 아래 버튼으로 이동하면 질문을 가져갑니다. 내용을 확인한 뒤 질문을 보내주세요.")


def is_followup(question):
    return bool(re.match(r"\s*(?:그럼|그러면|그것|그 항목|그 단어|이 단어|앞서|방금|위 (?:내용|결과)|왜|더 자세|예시|약어는|타입은)", question))


def lookup_question(request):
    if is_followup(request.question):
        remainder = re.sub(r"^\s*(?:그럼|그러면)\s*", "", request.question)
        if remainder != request.question and dictionary_question(remainder):
            return remainder
        for turn in reversed(request.history):
            if not is_followup(turn.question):
                return turn.question
    return request.question
