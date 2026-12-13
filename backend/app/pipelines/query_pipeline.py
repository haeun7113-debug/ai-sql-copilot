from ai.intent.inference import predict as intent_model
from ai.embedding.inference import predict as retrieve
from ai.reranker.inference import predict as rerank
from ai.text_to_sql.inference import predict as generate
from ai.sql_repair.inference import predict as validate
from ai.report.inference import predict as report
from app.schemas.chat import ChatResponse

def run(question: str) -> ChatResponse:
    intent = intent_model(question)
    candidates = rerank(intent, retrieve(intent))
    sql = generate(intent, candidates)
    validation = validate(sql)
    # Hard-coded fixture only. Never execute generated SQL in this starter.
    rows = [{"branch": "강남", "sales": 8500}, {"branch": "잠실", "sales": 7200}]
    return ChatResponse(question=question, intent=intent, candidates=candidates, sql=sql, validation=validation, rows=rows, report=report(rows))
