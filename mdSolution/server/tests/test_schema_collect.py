import unittest
from unittest.mock import patch

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from services.schemaInfo_service import insert_schema_info


class SchemaCollectTests(unittest.TestCase):
    def test_existing_column_is_refreshed_only_when_metadata_changes(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        with engine.begin() as conn:
            conn.execute(text("""
                CREATE TABLE TB_SCHEMA_INFO (
                    ID TEXT PRIMARY KEY,
                    TABLE_NM TEXT,
                    TABLE_COMMENT TEXT,
                    COLUMN_SEQ INTEGER,
                    COLUMN_NM TEXT,
                    COLUMN_COMMENT TEXT,
                    DATA_TYPE TEXT,
                    DATA_LENGTH INTEGER,
                    NULL_YN TEXT,
                    PK_YN TEXT,
                    UPDATE_DT TIMESTAMP
                )
            """))

        original = {
            "table_nm": "TB_USER",
            "table_comment": None,
            "column_seq": 1,
            "column_nm": "EMAIL",
            "column_comment": None,
            "data_type": "VARCHAR2",
            "data_length": 800,
            "null_yn": "Y",
            "pk_yn": "N",
        }
        changed = {
            **original,
            "table_comment": "Users",
            "column_comment": "Email",
            "data_type": "CHAR",
            "data_length": 200,
            "null_yn": "N",
        }

        with Session(engine) as db:
            with patch("services.schemaInfo_service.select_schema_info", return_value=[original]):
                first = insert_schema_info(db)
            with patch("services.schemaInfo_service.select_schema_info", return_value=[changed]):
                second = insert_schema_info(db)
                third = insert_schema_info(db)

            stored = db.execute(text("""
                SELECT TABLE_COMMENT, COLUMN_COMMENT, DATA_TYPE, DATA_LENGTH, NULL_YN
                FROM TB_SCHEMA_INFO WHERE ID = 'TB_USER_1'
            """)).one()
            count = db.execute(text("SELECT COUNT(*) FROM TB_SCHEMA_INFO")).scalar_one()

        self.assertEqual((first["inserted_count"], first["updated_count"], first["skipped_count"]), (1, 0, 0))
        self.assertEqual((second["inserted_count"], second["updated_count"], second["skipped_count"]), (0, 1, 0))
        self.assertEqual((third["inserted_count"], third["updated_count"], third["skipped_count"]), (0, 0, 1))
        self.assertEqual(tuple(stored), ("Users", "Email", "CHAR", 200, "N"))
        self.assertEqual(count, 1)


if __name__ == "__main__":
    unittest.main()
