"""Bounded metadata-only lookup. Names outrank descriptions before applying limits."""
import re
from sqlalchemy import case, func, or_
from repository.models.word import Word
from repository.models.term import Term
from repository.models.forbiddenWord_model import ForbiddenWord

ALIASES = (
    ("고객", "CUSTOMER", "CUST"),
    ("아이디", "식별자", "ID", "IDENTIFIER"),
    ("번호", "NUMBER", "NUM"),
    ("이름", "명칭", "NAME"),
    ("날짜", "일자", "DATE"),
    ("금액", "AMOUNT", "AMT"),
    ("주소", "ADDRESS", "ADDR"),
    ("코드", "CODE", "CD"),
)


def normalize(value):
    return re.sub(r"[^가-힣A-Za-z0-9]", "", value).upper()


def search_terms(query, extra=()):
    subject = re.split(r"(?:에\s*대해서|에\s*대해|에\s*관해|를\s*설명|을\s*설명|알려\s*줘|찾아\s*줘)", query)[0].strip()
    subject = re.sub(r"(?:이|가|은|는)?\s*(?:뭐야|뭔가요|무엇인가요|무엇인지)\s*[?!.]*$", "", subject).strip()
    terms = [normalize(subject)]
    terms += re.findall(r"[가-힣A-Za-z0-9]+", subject)
    compact = normalize(subject)
    ascii_parts = set(re.findall(r"[A-Za-z]+", subject.upper()))
    for group in ALIASES:
        if any((alias in compact if re.search(r"[가-힣]", alias) else alias in ascii_parts) for alias in group):
            terms.extend(group)
    for word in extra:
        if isinstance(word, str):
            terms.extend(re.findall(r"[가-힣A-Za-z0-9]+", word))
    return list(dict.fromkeys(normalize(term) for term in terms if 1 <= len(normalize(term)) <= 100))[:32]


def normalized_column(column):
    value = func.upper(column)
    for separator in (" ", "_", "-", "\t", "\n"):
        value = func.replace(value, separator, "")
    return value


def short_token_match(column, term):
    """ID/CD must match a token; VALID/PAID are not ID dictionary matches."""
    value = func.upper(column)
    for separator in ("_", "-", "\t", "\n", "/", ".", ",", "(", ")"):
        value = func.replace(value, separator, " ")
    return or_(value == term, value.startswith(term + " ", autoescape=True),
               value.endswith(" " + term, autoescape=True),
               value.contains(" " + term + " ", autoescape=True))


def candidates(db, model, query, *, extra=(), limit=40):
    terms = search_terms(query, extra)
    if not terms:
        return [], False
    logical = model.term_nm if model is Term else model.logical_nm
    physical = model.term_phy_nm if model is Term else model.physical_nm
    description = model.term_desc if model is Term else model.des
    ln, pn = normalized_column(logical), normalized_column(physical)
    clauses, scores = [], []
    primary = terms[0]
    scores.append(case((or_(ln == primary, pn == primary), 10000), else_=0))
    for term in terms:
        if term.isascii() and term.isalpha() and len(term) <= 2:
            name_match = or_(short_token_match(logical, term), short_token_match(physical, term))
            desc_match = short_token_match(description, term)
        else:
            name_match = or_(ln.contains(term, autoescape=True), pn.contains(term, autoescape=True))
            desc_match = func.upper(description).contains(term, autoescape=True)
        clauses.extend((name_match, desc_match))
        scores.append(case((or_(ln == term, pn == term), 300), (name_match, 100), (desc_match, 1), else_=0))
    rows = db.query(model.id, logical.label("logical_nm"), physical.label("physical_nm"),
                    description.label("des")).filter(or_(*clauses)).order_by(
        sum(scores).desc(), model.id.asc()
    ).limit(limit + 1).all()
    return [dict(id=row.id, logical_nm=row.logical_nm, physical_nm=row.physical_nm, des=row.des)
            for row in rows[:limit]], len(rows) > limit


def dictionary_question(question):
    ascii_parts = set(re.findall(r"[A-Za-z]+", question.upper()))
    return (any(word in question for word in ("등록", "검색", "찾아", "금지어", "금칙어"))
            or any((alias in question if re.search(r"[가-힣]", alias) else alias in ascii_parts)
                   for group in ALIASES for alias in group))


def lookup(db, question, *, forbidden_only=False):
    sources = []
    models = (("forbidden", ForbiddenWord),) if forbidden_only else (("term", Term), ("word", Word))
    for kind, model in models:
        rows, _ = candidates(db, model, question, limit=5)
        sources.extend(dict(kind=kind, **row) for row in rows)
    return sources


def lookup_answer(sources):
    if not sources:
        return "등록 사전에서 관련 항목을 찾지 못했습니다. 미등록으로 확정한 결과는 아닙니다. 논리명이나 물리명을 바꿔 검색해주세요."
    lines = ["등록 사전 검색 결과입니다. 검색된 항목의 정의를 확인해주세요."]
    labels = {"term": "표준 용어", "word": "표준 단어", "forbidden": "금칙어"}
    for source in sources:
        lines.append(f"[{labels[source['kind']]}] {source['logical_nm']} ({source['physical_nm']})\n{source['des']}")
    return "\n\n".join(lines)
