import { useState, type ChangeEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Pagination from "../../components/Pagination";
import CopilotPanel from "../../components/CopilotPanel";
import useCommonCode from "../../hooks/useCommonCodes";
import useTerms from "../../hooks/useTerms";
import type { TermCriteria } from "../../types/term";
import { getMenuAccess, useSession } from "../../hooks/useSession";

const formatDt = (updated_dt: string) => updated_dt.split("T")[0];

const TermList = () => {
  const { member, loading: sessionLoading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, sessionLoading || checkingAccess);
  // 논리명/물리명으로 검색 가능하게 해야 함
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = Number(searchParams.get("page")) || 1;
  const size = Number(searchParams.get("size")) || 10;
  // 주소창 값은 아무 문자열이나 올 수 있음 => LOGICAL / PHYSICAL 이 아니면 전부 "" (전체) 로 처리
  const rawCriteria = searchParams.get("criteria");
  const criParam: TermCriteria =
    rawCriteria === "LOGICAL" || rawCriteria === "PHYSICAL" ? rawCriteria : "";
  const keyParam = searchParams.get("keyword") || "";

  const { termData, loading } = useTerms(currentPage, size, criParam, keyParam);

  // 화면단보여지는 페이지수 제한하기
  const { total, total_pages } = termData;
  const pageSize = 10;
  const startPage = Math.floor((currentPage - 1) / pageSize) * pageSize + 1;
  const endPage = Math.min(startPage + pageSize - 1, total_pages);

  // common_code 테이블에서 값 가져와서 넣어두기 => 논리명/물리명 하드코딩에서 테이블에서 가져온 데이터로 업데이트
  const { commonCodeData } = useCommonCode();

  // 검색하기 위해 필요한 정보들 관리하기
  const [searchForm, setSearchForm] = useState({
    criteria: criParam,
    keyword: keyParam,
  });

  const { criteria, keyword } = searchForm;

  const onSearchChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSearchForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // 검색버튼 누를때 url 파라미터값 변경시켜주는 함수, 변경된 값들로 업데이트
  const onSearchClick = () => {
    setSearchParams({
      page: "1",
      size: String(size),
      criteria,
      keyword,
    });
  };

  // 검색 초기화 함수
  // 초기화 하면 처음 본 페이지 같이 보여주고 싶음 -> page:1, size:기존 사이즈 ==> 기존꺼 가져옴
  // 전체/논리/물리명 => 전체, 내가 검색하려했던거 사라지게
  const onSearchReset = () => {
    setSearchParams({
      page: "1",
      size: String(size),
    });
    setSearchForm((prev) => ({
      ...prev,
      criteria: "",
      keyword: "",
    }));
  };

  // 페이지 변경 함수 부모가 pagination에 전달해주기
  const onPageChange = (newPage: number) => {
    setSearchParams({
      page: String(newPage),
      size: String(size),
      criteria,
      keyword,
    });
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        <span className="text-slate-600">표준 용어</span>
      </div>

      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">표준 용어 사전</h1>

          <p className="mt-2 text-slate-500">
            표준 단어를 조합해서 만든 컬럼 용어를 관리합니다.
          </p>
        </div>
        {isMaster && <Link
          to="/dict/terms/write"
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          ➕ 용어 등록
        </Link>}
      </div>

      <CopilotPanel task="term" title="AI 표준 용어 도우미" placeholder="예: 고객 번호 용어의 단어 조합과 도메인 규칙을 설명해줘"
        context={JSON.stringify({ scope: "현재 페이지의 표준 용어만 포함", terms: termData.items.map(({ term_nm, term_phy_nm, term_desc, data_type, data_size }) => ({ term_nm, term_phy_nm, term_desc, data_type, data_size })) }, null, 2)} />

      {/* Search */}
      <div className="mb-6 flex gap-2">
        <select
          name="criteria"
          value={criteria}
          onChange={onSearchChange}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value="" key={""}>
            전체
          </option>
          {commonCodeData.nmType.map((code, idx) => (
            <option value={code.code_val} key={idx}>
              {code.code_nm}
            </option>
          ))}
        </select>

        <div className="flex flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-indigo-500">
          <input
            name="keyword"
            type="text"
            value={keyword}
            onChange={onSearchChange}
            placeholder="검색어를 입력하세요"
            className="flex-1 px-4 py-3 text-sm outline-none"
          />

          <button
            className="px-5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            onClick={onSearchClick}
          >
            검색
          </button>
        </div>

        <button
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
          onClick={onSearchReset}
        >
          초기화
        </button>
      </div>

      {/* Count */}
      <div className="mb-3 text-sm text-slate-500">
        전체 <span className="font-semibold text-slate-900">{total}</span>개의 용어
      </div>

      {/* Table : 목록은 찾기용 (조합에 쓰인 단어 등은 상세에서) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full table-fixed text-sm">
          <thead className="whitespace-nowrap border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="w-20 px-6 py-4 text-center font-medium text-slate-500">
                번호
              </th>
              <th className="w-48 px-6 py-4 text-left font-medium text-slate-500">
                논리명
              </th>

              <th className="w-48 px-6 py-4 text-left font-medium text-slate-500">
                물리명
              </th>

              <th className="w-40 px-6 py-4 text-center font-medium text-slate-500">
                타입
              </th>

              <th className="px-6 py-4 text-left font-medium text-slate-500">설명</th>

              <th className="w-32 px-6 py-4 text-center font-medium text-slate-500">
                수정일
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {termData.items.map((term, idx) => (
              <tr key={term.id} className="transition hover:bg-slate-50">
                <td className="px-6 py-5 text-center text-slate-400">
                  {total - (currentPage - 1) * size - idx}
                  {/* 전체 개수 - (지나온 페이지 수 * 사이즈) - (현재 페이지 안에서의 순서)  */}
                </td>
                <td className="truncate px-6 py-5">
                  <span className="font-medium text-slate-800">{term.term_nm}</span>
                </td>
                <td className="truncate px-6 py-5 font-mono text-slate-600">
                  {term.term_phy_nm}
                </td>
                {/* 타입(사이즈) 한 칸으로 : 사이즈가 null 이면 타입만 */}
                <td className="px-6 py-5 text-center">
                  <span className="whitespace-nowrap rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600">
                    {term.data_type}
                    {term.data_size === null ? "" : `(${term.data_size})`}
                  </span>
                </td>
                <td className="truncate px-6 py-5 text-slate-500" title={term.term_desc}>
                  {term.term_desc}
                </td>
                <td className="whitespace-nowrap px-6 py-5 text-center text-slate-400">
                  {formatDt(term.updated_dt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {termData.items.length === 0 && (
          <p className="py-16 text-center text-sm text-slate-400">
            {keyParam ? "검색 결과가 없습니다." : "등록된 용어가 없습니다."}
          </p>
        )}
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={total_pages}
        start={startPage}
        end={endPage}
        onPageChange={onPageChange}
      />
    </div>
  );
};

export default TermList;
