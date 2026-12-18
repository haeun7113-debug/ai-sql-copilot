from sqlalchemy.orm import Session
from sqlalchemy import select
from repository.models.common_code import CommonCode


def select_commonCode(db: Session):
    # 쿼리 정의
    query = db.query(CommonCode)

    # code_id 타입은 단 2개 허락됨. 2개별로 나눠서 주면 됨
    dataform = {"dType": [], "nmType": []}
    for row in query:
        if row.code_id == "dType":
            dataform["dType"].append({"code_nm": row.code_nm, "code_val": row.code_val})
        elif row.code_id == "nmType":
            dataform["nmType"].append({"code_nm": row.code_nm, "code_val": row.code_val})
    return dataform
