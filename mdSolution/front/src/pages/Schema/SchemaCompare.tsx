
import { Fragment, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  getSchemaCollect,
  type SchemaCollectResponse,
} from "../../apis/schemaCompareApi";
import useSchemaCompareHook from "../../hooks/useSchemaCompareHook";
import Pagination from "../../components/Pagination.tsx";
import CopilotPanel from "../../components/CopilotPanel";
import { getMenuAccess, useSession } from "../../hooks/useSession";

const STATUS_LABEL: Record<string, string> = {
  A: "일치",
  B: "불일치",
  C: "미등록",
};

const SchemaCompare = () => {
  const { member, loading: sessionLoading, checkingAccess } = useSession();
  const { isStaff } = getMenuAccess(member, sessionLoading || checkingAccess);
  const [searchParams, setSearchParams] = useSearchParams();

  const currentPage = Math.max(
      1,
      Number(searchParams.get("page")) || 1,
  );

  const size = Math.max(
      1,
      Number(searchParams.get("size")) || 10,
  );

  const criteria = searchParams.get("criteria") || "";
  const keyword = searchParams.get("keyword") || "";

  const {
    data,
    schemaCountInfo,
    loading,
    error,
    refresh,
  } = useSchemaCompareHook(
      currentPage,
      size,
      criteria,
      keyword,
  );
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // 페이지 변경
  const onPageChange = (newPage: number) => {
    setSearchParams({
      page: String(newPage),
      size: String(size),
      criteria,
      keyword,
    });
  };

  const [searchDraft, setSearchDraft] = useState({ keyword, text: keyword });
  const searchText = searchDraft.keyword === keyword ? searchDraft.text : keyword;

  const [collectInfo, setCollectInfo] =
      useState<SchemaCollectResponse | null>(null);

  const [collecting, setCollecting] = useState(false);
  const [showCollectResult, setShowCollectResult] =
      useState(false);

  // 검색 조건 URL 업데이트
  const updateParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    });

    setSearchParams(next);
  };

  // 비교 결과 필터 변경
  const changeCriteria = (value: string) => {
    updateParams({
      criteria: value,
      page: "1",
    });
  };

  // 검색
  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();

    updateParams({
      keyword: searchText.trim(),
      page: "1",
    });
  };

  // 스키마 수집
  const handleSchemaCollect = async () => {
    if (collecting || !isStaff) return;

    setCollecting(true);

    try {
      const result = await getSchemaCollect();

      setCollectInfo(result);
      setShowCollectResult(true);

      await refresh();

      alert("스키마 수집 완료");
    } catch (err) {
      console.error(err);
      alert("스키마 수집 실패");
    } finally {
      setCollecting(false);
    }
  };

  // 비교 결과별 스타일
  const statusClass = (status: string) => {
    if (status === "A") {
      return "bg-emerald-50 text-emerald-700";
    }

    if (status === "B") {
      return "bg-red-50 text-red-600";
    }

    return "bg-amber-50 text-amber-700";
  };

  const mismatchClass = "bg-red-50 font-medium text-red-600";

  const isMismatch = (status: string) => status === "B";

  // 페이지네이션: 한 묶음에 표시할 페이지 번호 개수
  const total_pages = data.total_pages;
  const pageSize = 10;

  const startPage =
      Math.floor((currentPage - 1) / pageSize) * pageSize + 1;

  const endPage = Math.min(
      startPage + pageSize - 1,
      total_pages,
  );

  return (
      <div className="mx-auto max-w-[1600px] p-6">
        {/* 상단 경로 */}
        <div className="mb-8 text-sm text-slate-400">
          Home <span className="mx-2">/</span>
          <span className="text-slate-600">스키마 비교</span>
        </div>

        {/* 제목 및 스키마 수집 버튼 */}
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              스키마 · 용어 비교
            </h1>

            <p className="mt-2 text-slate-500">
              DB에서 수집한 컬럼이 표준 용어와 일치하는지 확인해요.
            </p>
          </div>

          {isStaff && <div className="flex flex-col items-end gap-2">
            <button
                type="button"
                onClick={handleSchemaCollect}
                disabled={collecting}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {collecting ? "수집 중..." : "스키마 수집"}
            </button>

            <p className="text-xs text-slate-400">
              {collectInfo ? (
                  <>
                    수집 시간 {collectInfo.started_dt.replace("T", " ")}
                    {" · "}테이블 {collectInfo.table_count}개
                    {" · "}컬럼 {collectInfo.column_count}개
                  </>
              ) : (
                  "이번 화면에서 수집한 정보가 없습니다."
              )}
            </p>
          </div>}
        </div>

        <CopilotPanel task="schema" title="AI 스키마 비교 해설" placeholder="현재 페이지의 불일치 사유와 수정 우선순위를 설명해줘"
          context={JSON.stringify({ scope: "현재 페이지의 비교 결과만 포함", items: data.items.map(({ table_nm, column_nm, data_type, data_size, term_phy_nm, term_type, term_size, match_status, comparison_reasons }) => ({ table_nm, column_nm, data_type, data_size, term_phy_nm, term_type, term_size, match_status, comparison_reasons })) }, null, 2)} />

        {/* 스키마 수집 결과 */}
        {showCollectResult && collectInfo && (
            <div className="mb-6 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm">
              <p className="text-emerald-700">
                {collectInfo.message}: 새로 추가{" "}
                <strong>{collectInfo.inserted_count}건</strong>,
                갱신{" "}
                <strong>{collectInfo.updated_count}건</strong>,
                변경 없음{" "}
                <strong>{collectInfo.skipped_count}건</strong>
              </p>

              <button
                  type="button"
                  onClick={() => setShowCollectResult(false)}
                  aria-label="수집 결과 닫기"
                  className="text-emerald-600"
              >
                ✕
              </button>
            </div>
        )}

        {/* 통계 카드 */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              label: "전체 컬럼",
              count: schemaCountInfo?.all_count ?? 0,
              color: "text-slate-800",
              criteria: "",
            },
            {
              label: "일치",
              count: schemaCountInfo?.a_count ?? 0,
              color: "text-emerald-600",
              criteria: "A",
            },
            {
              label: "불일치",
              count: schemaCountInfo?.b_count ?? 0,
              color: "text-red-500",
              criteria: "B",
            },
            {
              label: "미등록",
              count: schemaCountInfo?.c_count ?? 0,
              color: "text-amber-500",
              criteria: "C",
            },
          ].map((item) => (
              <button
                  type="button"
                  key={item.label}
                  onClick={() => changeCriteria(item.criteria)}
                  className={`rounded-xl border bg-white p-5 text-left transition hover:border-indigo-300 hover:shadow-sm ${
                      criteria === item.criteria
                          ? "border-indigo-400 ring-1 ring-indigo-100"
                          : "border-slate-200"
                  }`}
              >
                <p className="text-sm text-slate-500">{item.label}</p>

                <p className={`mt-2 text-2xl font-bold ${item.color}`}>
                  {item.count.toLocaleString()}
                </p>
              </button>
          ))}
        </div>

        {/* 비교 목록 */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            {/* 결과 필터 탭 */}
            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-sm">
              {[
                { label: "전체", value: "" },
                { label: "일치", value: "A" },
                { label: "불일치", value: "B" },
                { label: "미등록", value: "C" },
              ].map((tab) => (
                  <button
                      type="button"
                      key={tab.value || "all"}
                      onClick={() => changeCriteria(tab.value)}
                      className={`rounded-md px-4 py-2 ${
                          criteria === tab.value
                              ? "bg-white font-semibold text-slate-800 shadow-sm"
                              : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    {tab.label}
                  </button>
              ))}
            </div>

            {/* 검색 */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                  type="text"
                  value={searchText}
                  onChange={(event) => setSearchDraft({ keyword, text: event.target.value })}
                  placeholder="테이블명, 컬럼명 또는 용어 검색"
                  className="w-full min-w-0 rounded-lg border border-slate-200 px-4 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 lg:w-80"
              />

              <button
                  type="submit"
                  className="shrink-0 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                검색
              </button>
            </form>
          </div>

          {/* 비교 테이블 */}
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[1000px] table-fixed text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
              <tr className="border-b border-slate-200 text-xs">
                <th
                    colSpan={4}
                    className="px-4 py-3 text-left font-semibold text-slate-500"
                >
                  스키마 (TB_SCHEMA_INFO)
                </th>

                <th
                    colSpan={3}
                    className="border-l border-slate-200 px-4 py-3 text-left font-semibold text-slate-500"
                >
                  용어 사전 (TB_TERM)
                </th>
              </tr>

              <tr className="text-left text-slate-500">
                <th className="w-[20%] px-4 py-3 font-medium">테이블</th>
                <th className="w-[12%] px-4 py-3 font-medium">컬럼명</th>
                <th className="w-[15%] px-4 py-3 font-medium">코멘트</th>
                <th className="w-[13%] px-4 py-3 font-medium">
                  타입 / 크기
                </th>
                <th className="w-[10%] border-l border-slate-200 px-4 py-3 font-medium">
                  용어명
                </th>
                <th className="w-[17%] px-4 py-3 font-medium">물리명&도메인</th>
                <th className="w-[15%] border-l border-slate-200 px-4 py-3 text-center font-medium">
                  비교 결과
                </th>
              </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
              {loading ? (
                  <tr>
                    <td
                        colSpan={7}
                        className="px-4 py-16 text-center text-slate-400"
                    >
                      스키마 비교 목록을 불러오는 중입니다...
                    </td>
                  </tr>
              ) : error ? (
                  <tr>
                    <td
                        colSpan={7}
                        className="px-4 py-16 text-center text-red-500"
                    >
                      {error}

                      <button
                          type="button"
                          onClick={() => void refresh()}
                          className="ml-3 underline"
                      >
                        다시 시도
                      </button>
                    </td>
                  </tr>
              ) : data.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center">
                      <p className="text-slate-500">
                        조회된 스키마가 없습니다.
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        검색 조건을 변경하거나 스키마를 수집해 주세요.
                      </p>
                    </td>
                  </tr>
              ) : (
                  data.items.map((item, index) => {
                    const status = item.match_status;
                    const mismatch = isMismatch(status);
                    const rowKey = `${currentPage}-${item.table_nm}-${item.column_seq}-${index}`;
                    const isExpanded = expandedRow === rowKey;
                    const hasDetails = status !== "A";
                    const detailId = `schema-detail-${currentPage}-${index}`;

                    return (
                      <Fragment key={rowKey}>
                        <tr
                            className="transition hover:bg-slate-50"
                        >
                          <td
                              className="break-all px-2 py-2 font-mono text-xs text-slate-500"
                              title={item.table_nm ?? ""}
                          >
                            {item.table_nm || "-"}
                          </td>

                          <td className="break-words px-4 py-3 font-mono font-medium text-slate-800">
                            {item.column_nm || "-"}
                          </td>

                          <td
                              className={`break-words px-4 py-3 ${
                                  mismatch &&
                                  item.column_comment !== item.term_nm
                                      ? mismatchClass
                                      : "text-slate-700"
                              }`}
                          >
                            {item.column_comment || (
                                <span className="text-slate-300">
                            코멘트 없음
                          </span>
                            )}
                          </td>

                          <td
                              className={`break-words px-4 py-3 font-mono text-xs ${
                                  mismatch && item.comparison_reasons.some(
                                      (reason) => ["DATA_TYPE_MISMATCH", "DATA_SIZE_MISMATCH"].includes(reason.code)
                                  )
                                      ? mismatchClass
                                      : "text-slate-500"
                              }`}
                          >
                            {item.data_type || "-"}
                            {item.data_size != null
                                ? `(${item.data_size})`
                                : ""}
                          </td>

                          <td
                              className={`break-words border-l border-slate-100 px-4 py-3 ${
                                  status === "C"
                                      ? "text-slate-300"
                                      : mismatch &&
                                      item.column_comment !== item.term_nm
                                          ? mismatchClass
                                          : "text-slate-700"
                              }`}
                          >
                            {item.term_nm || "-"}
                          </td>

                          <td
                              className={`break-words px-4 py-3 font-mono text-xs ${
                                  status === "C"
                                      ? "text-slate-300"
                                      : mismatch &&
                                      item.column_nm !== item.term_phy_nm
                                          ? mismatchClass
                                          : "text-slate-500"
                              }`}
                          >
                            {item.term_phy_nm || "-"}
                            {item.term_type
                                ? ` · ${item.term_type}${
                                    item.term_size != null
                                        ? `(${item.term_size})`
                                        : ""
                                }`
                                : ""}
                          </td>

                          <td className="border-l border-slate-100 px-4 py-3 text-left align-top">
                        <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}
                        >
                          {STATUS_LABEL[status] ?? "미확인"}
                        </span>
                            {item.comparison_reasons[0] && (
                              <p className="mt-2 break-words font-medium text-slate-700">
                                {item.comparison_reasons[0].message}
                                {item.comparison_reasons.length > 1 && ` 외 ${item.comparison_reasons.length - 1}건`}
                              </p>
                            )}
                            {hasDetails && (
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={detailId}
                                onClick={() => setExpandedRow(isExpanded ? null : rowKey)}
                                className="mt-2 font-medium text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
                              >
                                {isExpanded ? "상세 닫기" : `상세 보기 · 추천 ${item.recommended_terms.length}개`}
                              </button>
                            )}
                          </td>
                        </tr>
                        {hasDetails && isExpanded && (
                          <tr id={detailId} className="bg-slate-50/80">
                            <td colSpan={7} className="border-t border-slate-200 px-5 py-5">
                              <div className="grid gap-6 text-sm lg:grid-cols-2">
                                <section aria-label="비교 사유">
                                  <h3 className="font-semibold text-slate-800">비교 사유</h3>
                                  {item.comparison_reasons.length > 0 ? (
                                    <ul className="mt-3 flex flex-wrap gap-2">
                                      {item.comparison_reasons.map((reason) => (
                                        <li key={reason.code} className="rounded-md border border-amber-200 bg-white px-3 py-2 text-amber-900">
                                          {reason.message}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <p className="mt-3 text-slate-500">표시할 비교 사유가 없습니다.</p>
                                  )}
                                </section>
                                <section aria-label="추천 표준 용어">
                                  <h3 className="font-semibold text-slate-800">추천 표준 용어</h3>
                                  <p className="mt-1 text-xs text-slate-500">물리명 기준 후보입니다. 자동으로 연결되지 않으므로 의미를 확인해 주세요.</p>
                                  {item.recommended_terms.length > 0 ? (
                                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                                      {item.recommended_terms.map((term) => (
                                        <li key={term.id} className="rounded-lg border border-indigo-100 bg-white p-3">
                                          <p className="font-semibold text-slate-800">{term.term_nm}</p>
                                          <p className="mt-1 font-mono text-xs text-slate-600">{term.term_phy_nm} · {term.data_type}{term.data_size != null ? `(${term.data_size})` : ""}</p>
                                          <p className="mt-2 text-xs text-indigo-700">{term.reason}</p>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <p className="mt-3 text-slate-500">물리명이 일치하는 용어가 없습니다.</p>
                                  )}
                                </section>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
              )}
              </tbody>
            </table>

            {/* 페이지네이션 */}
            <Pagination
                currentPage={currentPage}
                totalPages={total_pages}
                start={startPage}
                end={endPage}
                onPageChange={onPageChange}
                showGroupButtons={true}
                groupSize={pageSize}
            />
          </div>
        </div>
      </div>
  );
};

export default SchemaCompare;
