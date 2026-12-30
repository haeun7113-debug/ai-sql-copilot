from sqlalchemy.orm import Session
from sqlalchemy import select, func, text
from datetime import datetime
from collections import OrderedDict
from repository.models.schema_model import SchemaInfo


import math

SCHEMA_INFO_SELECT_SQL = """
SELECT
       C.TABLE_NAME		AS TABLE_NM,
       TC.COMMENTS		AS TABLE_COMMENT,
       C.COLUMN_ID		AS COLUMN_SEQ,
       C.COLUMN_NAME	AS COLUMN_NM,
       CC.COMMENTS		AS COLUMN_COMMENT,
       C.DATA_TYPE,
       C.DATA_LENGTH,
       C.NULLABLE		AS NULL_YN,
       CASE
           WHEN PK.COLUMN_NAME IS NOT NULL THEN 'Y'
           ELSE 'N'
       END                          AS PK_YN
FROM USER_TAB_COLUMNS C
LEFT JOIN USER_TAB_COMMENTS TC
       ON TC.TABLE_NAME = C.TABLE_NAME
LEFT JOIN USER_COL_COMMENTS CC
       ON CC.TABLE_NAME = C.TABLE_NAME
      AND CC.COLUMN_NAME = C.COLUMN_NAME
LEFT JOIN (
    SELECT
           ACC.TABLE_NAME,
           ACC.COLUMN_NAME,
           ACC.POSITION
    FROM USER_CONSTRAINTS AC
    JOIN USER_CONS_COLUMNS ACC
      ON ACC.CONSTRAINT_NAME = AC.CONSTRAINT_NAME
     AND ACC.TABLE_NAME = AC.TABLE_NAME
    WHERE AC.CONSTRAINT_TYPE = 'P'
) PK
       ON PK.TABLE_NAME = C.TABLE_NAME
      AND PK.COLUMN_NAME = C.COLUMN_NAME
ORDER BY C.TABLE_NAME, C.COLUMN_ID
"""
SCHEMA_COMPARE_SELECT_SQL = """
SELECT
    FILTERED.*,
    COUNT(*) OVER() AS TOTAL_COUNT
FROM (
    SELECT *
    FROM (
        SELECT
            A.TABLE_NM,
            A.COLUMN_NM,
            A.COLUMN_COMMENT,
            A.DATA_TYPE,
            A.DATA_LENGTH AS DATA_SIZE,
            B.TERM_NM,
            B.TERM_PHY_NM,
            B.DATA_TYPE AS TERM_TYPE,
            B.DATA_SIZE AS TERM_SIZE,
            CASE
                WHEN B.TERM_NM IS NULL THEN 'C'
                WHEN A.DATA_TYPE = B.DATA_TYPE
                 AND A.DATA_LENGTH = B.DATA_SIZE
                 AND A.COLUMN_NM = B.TERM_PHY_NM
                THEN 'A'
                ELSE 'B'
            END AS MATCH_STATUS,
            A.COLUMN_SEQ
        FROM TB_SCHEMA_INFO A
        LEFT JOIN TB_TERM B
            ON A.COLUMN_COMMENT = B.TERM_NM
    )
    WHERE (:criteria IS NULL OR MATCH_STATUS = :criteria)
      AND (
            :keyword IS NULL
            OR TABLE_NM LIKE '%' || :keyword || '%'
            OR COLUMN_NM LIKE '%' || :keyword || '%'
            OR COLUMN_COMMENT LIKE '%' || :keyword || '%'
            OR TERM_NM LIKE '%' || :keyword || '%'
            OR TERM_PHY_NM LIKE '%' || :keyword || '%'
      )
) FILTERED
ORDER BY TABLE_NM, COLUMN_SEQ
OFFSET :offset ROWS
FETCH NEXT :size ROWS ONLY
"""

SCHEMA_SELECT_COUNT = """
SELECT
	COUNT(*) AS ALL_COUNT,
	SUM(CASE
            WHEN B.TERM_NM IS NOT NULL
             AND A.DATA_TYPE = B.DATA_TYPE
             AND A.DATA_LENGTH = B.DATA_SIZE
             AND A.COLUMN_NM = B.TERM_PHY_NM
            THEN 1
            ELSE 0
        END) AS A_COUNT,
    SUM(CASE
            WHEN B.TERM_NM IS NOT NULL
             AND (
                    A.DATA_TYPE <> B.DATA_TYPE
                 OR A.DATA_LENGTH <> B.DATA_SIZE
                 OR A.COLUMN_NM <> B.TERM_PHY_NM
                 OR A.DATA_TYPE IS NULL
                 OR B.DATA_TYPE IS NULL
                 OR A.DATA_LENGTH IS NULL
                 OR B.DATA_SIZE IS NULL
                 OR A.COLUMN_NM IS NULL
                 OR B.TERM_PHY_NM IS NULL
             )
            THEN 1
            ELSE 0
        END) AS B_COUNT,
    SUM(CASE
            WHEN B.TERM_NM IS NULL THEN 1
            ELSE 0
        END) AS C_COUNT
FROM TB_SCHEMA_INFO A
LEFT JOIN TB_TERM B ON (A.COLUMN_COMMENT = B.TERM_NM)
"""

def select_schema_count(db:Session):
    result = db.execute(text(SCHEMA_SELECT_COUNT))
    row = result.mappings().one()

    return row

def select_schema_compare_list(
    db: Session,
    page: int,
    size: int,
    criteria: str,
    keyword: str
):
    offset = (page - 1) * size

    result = db.execute(
        text(SCHEMA_COMPARE_SELECT_SQL),
        {
            "offset": offset,
            "size": size,
            "keyword": keyword or None,
            "criteria": criteria or None,
        }
    )

    rows = result.mappings().all()

    # 조회 결과가 있으면 전체 개수 가져오기
    total = rows[0]["total_count"] if rows else 0
    total_pages = math.ceil(total / size) if size > 0 else 0

    print(f"전체 데이터 개수(total): {total}")
    print(f"전체 페이지 수(total_pages): {total_pages}")
    print(f"현재 페이지: {page}")
    print(f"현재 페이지 조회 건수: {len(rows)}")

    # 프론트엔드 응답에서 TOTAL_COUNT 컬럼 제거
    items = [
        {key: value for key, value in row.items() if key != "total_count"}
        for row in rows
    ]

    return {
        "items": items,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "criteria": criteria,
        "keyword": keyword,
    }

def select_schema_info(db: Session): 
    result = db.execute(text(SCHEMA_INFO_SELECT_SQL))
    rows = result.mappings().all()

    return rows

def insert_schema_info(db: Session):
    started_dt = datetime.now()
    rows = select_schema_info(db)

    try:
        table_count = len({row["table_nm"] for row in rows})
        column_count = len(rows)

        inserted_count = 0
        updated_count = 0
        skipped_count = 0

        for row in rows:
            schema_id = (
                row["table_nm"] + "_" + str(row["column_seq"])
            )

            values = {
                "ID": schema_id,
                "TABLE_NM": row["table_nm"],
                "TABLE_COMMENT": row["table_comment"],
                "COLUMN_SEQ": row["column_seq"],
                "COLUMN_NM": row["column_nm"],
                "COLUMN_COMMENT": row["column_comment"],
                "DATA_TYPE": row["data_type"],
                "DATA_LENGTH": row["data_length"],
                "NULL_YN": row["null_yn"],
                "PK_YN": row["pk_yn"],
            }

            existing = db.execute(
                text("""
                    SELECT TABLE_NM, TABLE_COMMENT, COLUMN_SEQ, COLUMN_NM,
                           COLUMN_COMMENT, DATA_TYPE, DATA_LENGTH, NULL_YN, PK_YN
                    FROM TB_SCHEMA_INFO
                    WHERE ID = :ID
                """),
                {"ID": schema_id},
            ).first()

            if existing:
                current = tuple(existing)
                latest = tuple(values[key] for key in (
                    "TABLE_NM", "TABLE_COMMENT", "COLUMN_SEQ", "COLUMN_NM",
                    "COLUMN_COMMENT", "DATA_TYPE", "DATA_LENGTH", "NULL_YN", "PK_YN",
                ))
                if current == latest:
                    skipped_count += 1
                    continue

                db.execute(
                    text("""
                        UPDATE TB_SCHEMA_INFO
                        SET TABLE_NM = :TABLE_NM,
                            TABLE_COMMENT = :TABLE_COMMENT,
                            COLUMN_SEQ = :COLUMN_SEQ,
                            COLUMN_NM = :COLUMN_NM,
                            COLUMN_COMMENT = :COLUMN_COMMENT,
                            DATA_TYPE = :DATA_TYPE,
                            DATA_LENGTH = :DATA_LENGTH,
                            NULL_YN = :NULL_YN,
                            PK_YN = :PK_YN,
                            UPDATE_DT = CURRENT_TIMESTAMP
                        WHERE ID = :ID
                    """),
                    values,
                )
                updated_count += 1
                continue

            db.execute(
                text("""
                    INSERT INTO TB_SCHEMA_INFO (
                        ID,
                        TABLE_NM,
                        TABLE_COMMENT,
                        COLUMN_SEQ,
                        COLUMN_NM,
                        COLUMN_COMMENT,
                        DATA_TYPE,
                        DATA_LENGTH,
                        NULL_YN,
                        PK_YN
                    ) VALUES (
                        :ID,
                        :TABLE_NM,
                        :TABLE_COMMENT,
                        :COLUMN_SEQ,
                        :COLUMN_NM,
                        :COLUMN_COMMENT,
                        :DATA_TYPE,
                        :DATA_LENGTH,
                        :NULL_YN,
                        :PK_YN
                    )
                """),
                values,
            )

            inserted_count += 1

        db.commit()

        return {
            "message": "스키마 수집 완료",
            "started_dt": started_dt.isoformat(
                timespec="seconds"
            ),
            "inserted_count": inserted_count,
            "updated_count": updated_count,
            "skipped_count": skipped_count,
            "table_count": table_count,
            "column_count": column_count
        }

    except Exception:
        db.rollback()
        raise


def select_erd_schema(db: Session):
    query = (
        select(SchemaInfo).order_by(
            SchemaInfo.table_nm,
            SchemaInfo.column_seq
        )
    )

    rows = db.scalars(query).all()

    tables = OrderedDict()

    for row in rows:
        table_nm = row.table_nm

        if table_nm not in tables:
            tables[table_nm] = {
                "table_nm": table_nm,
                "table_comment": row.table_comment,
                "columns": [],
            }

        tables[table_nm]["columns"].append({
            "column_seq": row.column_seq,
            "column_nm": row.column_nm,
            "column_comment": row.column_comment,
            "data_type": row.data_type,
            "data_length": row.data_length,
            "null_yn": row.null_yn,
            "pk_yn": row.pk_yn,
        })

    return list(tables.values())
