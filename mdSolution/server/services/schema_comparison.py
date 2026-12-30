"""DB 연결 없이 비교 사유와 물리명 추천 근거를 생성한다."""

SIZELESS_TYPES = {"DATE", "TIMESTAMP", "CLOB"}


def normalize_physical_name(value):
    return (value or "").strip().upper()


def comparison_reasons(item):
    if not (item.get("column_comment") or "").strip():
        return [{"code": "MISSING_COLUMN_DESCRIPTION", "message": "컬럼 설명 없음"}]
    if item.get("term_nm") is None:
        return [{"code": "STANDARD_TERM_NOT_FOUND", "message": "해당 표준 용어 없음"}]

    reasons = []
    for actual, expected, code, message in (
        ("column_nm", "term_phy_nm", "COLUMN_NAME_MISMATCH", "컬럼명 다름"),
        ("data_type", "term_type", "DATA_TYPE_MISMATCH", "타입 다름"),
        ("data_size", "term_size", "DATA_SIZE_MISMATCH", "길이 다름"),
    ):
        if actual == "data_size" and item.get("term_size") is None and item.get("term_type") in SIZELESS_TYPES:
            continue
        left, right = item.get(actual), item.get(expected)
        # SQL의 NULL 비교와 동일하게 누락된 기준 값도 일치로 보지 않는다.
        if left is None or right is None or left != right:
            reasons.append({"code": code, "message": message})
    return reasons


def term_recommendation(column_name, term):
    exact = column_name == term["term_phy_nm"]
    return {
        **term,
        "reason_code": "PHYSICAL_NAME_EXACT" if exact else "PHYSICAL_NAME_NORMALIZED",
        "reason": "컬럼명과 물리명 일치" if exact else "대소문자·앞뒤 공백 제외 시 물리명 일치",
    }
