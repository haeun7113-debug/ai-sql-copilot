import unittest
from unittest.mock import MagicMock

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from services.schema_comparison import comparison_reasons
from services.schemaInfo_service import (
    SCHEMA_COMPARISON_SQL, SCHEMA_SELECT_COUNT,
    select_schema_compare_list, select_term_candidates,
)


class SchemaComparisonTests(unittest.TestCase):
    def setUp(self):
        self.item = {
            "column_comment": "고객번호", "column_nm": "CUST_ID",
            "data_type": "NUMBER", "data_size": 10,
            "term_nm": "고객번호", "term_phy_nm": "CUST_ID",
            "term_type": "NUMBER", "term_size": 10,
        }

    def codes(self, **changes):
        return [r["code"] for r in comparison_reasons({**self.item, **changes})]

    def test_missing_description_is_distinct_from_missing_term(self):
        for description in (None, "", "   "):
            self.assertEqual(self.codes(column_comment=description, term_nm=None),
                             ["MISSING_COLUMN_DESCRIPTION"])
        self.assertEqual(self.codes(term_nm=None), ["STANDARD_TERM_NOT_FOUND"])

    def test_all_mismatches_are_reported_together(self):
        self.assertEqual(self.codes(column_nm="OTHER", data_type="VARCHAR2", data_size=50),
                         ["COLUMN_NAME_MISMATCH", "DATA_TYPE_MISMATCH", "DATA_SIZE_MISMATCH"])
        self.assertEqual(self.codes(), [])
        self.assertEqual(self.codes(term_size=None), ["DATA_SIZE_MISMATCH"])

    def test_sizeless_domains_ignore_storage_length(self):
        for data_type in ("DATE", "TIMESTAMP", "CLOB"):
            self.assertEqual(self.codes(data_type=data_type, term_type=data_type,
                                        data_size=7, term_size=None), [])

    def test_list_preserves_pagination_and_adds_candidates_without_changing_status(self):
        db = MagicMock()
        row = {**self.item, "match_status": "C", "term_nm": None,
               "column_comment": None, "total_count": 11}
        terms = [
            {"id": 1, "term_nm": "다른후보", "term_phy_nm": "cust_id", "data_type": "NUMBER", "data_size": 10},
            {"id": 2, "term_nm": "고객번호", "term_phy_nm": "CUST_ID", "data_type": "NUMBER", "data_size": 10},
        ]
        db.execute.return_value.mappings.return_value.all.side_effect = [[row], terms]
        result = select_schema_compare_list(db, 2, 10, "C", "")
        self.assertEqual((result["total"], result["total_pages"], result["page"]), (11, 2, 2))
        item = result["items"][0]
        self.assertEqual(item["match_status"], "C")
        self.assertEqual(item["comparison_reasons"][0]["code"], "MISSING_COLUMN_DESCRIPTION")
        self.assertEqual([t["id"] for t in item["recommended_terms"]], [2, 1])
        self.assertEqual(item["recommended_terms"][1]["reason_code"], "PHYSICAL_NAME_NORMALIZED")

    def test_empty_page_does_not_query_candidates(self):
        db = MagicMock()
        db.execute.return_value.mappings.return_value.all.return_value = []
        result = select_schema_compare_list(db, 1, 10, "", "")
        self.assertEqual(result["items"], [])
        self.assertEqual(db.execute.call_count, 1)

    def test_sql_judgment_counts_and_candidate_lookup_in_memory(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        with Session(engine) as db:
            db.execute(text("CREATE TABLE TB_TERM (ID INTEGER, TERM_NM TEXT, TERM_PHY_NM TEXT, DATA_TYPE TEXT, DATA_SIZE INTEGER)"))
            db.execute(text("CREATE TABLE TB_SCHEMA_INFO (TABLE_NM TEXT, COLUMN_NM TEXT, COLUMN_COMMENT TEXT, DATA_TYPE TEXT, DATA_LENGTH INTEGER, COLUMN_SEQ INTEGER)"))
            db.execute(text("INSERT INTO TB_TERM VALUES (1, '등록일', 'REG_DT', 'DATE', NULL), (2, '고객번호', 'CUST_ID', 'NUMBER', 10)"))
            db.execute(text("INSERT INTO TB_SCHEMA_INFO VALUES ('T', 'REG_DT', '등록일', 'DATE', 7, 1), ('T', 'OTHER', '고객번호', 'VARCHAR2', 50, 2), ('T', 'CUST_ID', NULL, 'NUMBER', 10, 3)"))
            rows = [{key.lower(): value for key, value in r.items()}
                    for r in db.execute(text(SCHEMA_COMPARISON_SQL)).mappings()]
            self.assertEqual([r["match_status"] for r in rows], ["A", "B", "C"])
            for row in rows:
                self.assertEqual(not comparison_reasons(row), row["match_status"] == "A")
            count = db.execute(text(SCHEMA_SELECT_COUNT)).mappings().one()
            self.assertEqual(tuple(count.values()), (3, 1, 1, 1))
            candidates = select_term_candidates(db, rows)
            self.assertEqual(list(candidates), ["CUST_ID"])
            self.assertEqual(candidates["CUST_ID"][0]["id"], 2)
        engine.dispose()


if __name__ == "__main__":
    unittest.main()
