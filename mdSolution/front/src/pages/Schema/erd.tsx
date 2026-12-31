import { useEffect, useMemo, useState } from "react";
import { getErdSchema } from "../../apis/schemaCompareApi.ts";
import type { SchemaTable } from "../../types/schema.ts";
import "./erd.css";
import CopilotPanel from "../../components/CopilotPanel";

export default function SchemaErd() {
  const [tables, setTables] = useState<SchemaTable[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSchema = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getErdSchema();
        setTables(data);
      } catch (err) {
        console.error("스키마 조회 실패:", err);
        setError("스키마 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };

    fetchSchema();
  }, []);

  const filteredTables = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) return tables;

    return tables
        .map((table) => ({
          ...table,
          columns: table.columns.filter((column) => {
            return (
                column.column_nm.toLowerCase().includes(search) ||
                (column.column_comment ?? "")
                    .toLowerCase()
                    .includes(search)
            );
          }),
        }))
        .filter((table) => {
          return (
              table.table_nm.toLowerCase().includes(search) ||
              (table.table_comment ?? "").toLowerCase().includes(search) ||
              table.columns.length > 0
          );
        });
  }, [tables, keyword]);

  if (loading) {
    return <div className="erd-message">스키마 정보를 불러오는 중...</div>;
  }

  if (error) {
    return <div className="erd-error">{error}</div>;
  }

  return (
      <div className="erd-page">
        <div className="erd-header">
          <div>
            <h2>스키마 ERD</h2>
            <p>테이블과 컬럼 정보를 확인할 수 있습니다.</p>
          </div>

          <div className="erd-summary">
            테이블 <strong>{filteredTables.length}</strong>개
          </div>
        </div>

        <CopilotPanel task="erd" title="AI 테이블 구조 설명" placeholder="참고 정보의 테이블 역할과 키 구조를 설명해줘. 추정 관계는 구분해줘."
          context={JSON.stringify({ scope: "검색 결과 중 앞 5개 테이블, 테이블당 앞 12개 컬럼만 포함", tables: filteredTables.slice(0, 5).map(({ table_nm, columns }) => ({ table_nm, columns: columns.slice(0, 12).map(({ column_nm, data_type, null_yn, pk_yn }) => ({ column_nm, data_type, null_yn, pk_yn })) })) }, null, 2)} />
        <div className="erd-toolbar">
          <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="테이블명 또는 컬럼명 검색"
              aria-label="테이블명 또는 컬럼명 검색"
          />
        </div>

        {filteredTables.length === 0 ? (
            <div className="erd-empty">
              조회된 스키마 정보가 없습니다.
            </div>
        ) : (
            <div className="erd-grid">
              {filteredTables.map((table) => (
                  <section
                      className="erd-table-card"
                      key={table.table_nm}
                  >
                    <header className="erd-card-header">
                      <div className="erd-table-name">
                        <h3>{table.table_nm}</h3>
                        <p>{table.table_comment || "설명 없음"}</p>
                      </div>

                      <span className="erd-column-count">
                  {table.columns.length} columns
                </span>
                    </header>

                    <div className="erd-column-list">
                      {table.columns.map((column) => (
                          <div
                              className="erd-column-row"
                              key={column.column_seq}
                          >
                            <div className="erd-column-main">
                              <div className="erd-column-name">
                                {column.pk_yn === "Y" && (
                                    <span
                                        className="erd-pk"
                                        title="기본키"
                                    >
                            PK
                          </span>
                                )}

                                <span>{column.column_nm}</span>
                              </div>

                              <div className="erd-column-comment">
                                {column.column_comment || "설명 없음"}
                              </div>
                            </div>

                            <div className="erd-column-meta">
                      <span className="erd-data-type">
                        {column.data_type}
                        {column.data_length != null &&
                            !column.data_type.startsWith("TIMESTAMP") &&
                            `(${column.data_length})`}
                      </span>

                              <span
                                  className={
                                    column.null_yn === "N"
                                        ? "erd-null required"
                                        : "erd-null optional"
                                  }
                              >
                        {column.null_yn === "N"
                            ? "NOT NULL"
                            : "NULL"}
                      </span>
                            </div>
                          </div>
                      ))}
                    </div>
                  </section>
              ))}
            </div>
        )}
      </div>
  );
}
