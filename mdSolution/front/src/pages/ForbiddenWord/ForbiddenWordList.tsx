import { useEffect, useState, type ChangeEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Pagination from "../../components/Pagination";
import ForbiddenAiSearch from "../../components/ForbiddenAiSearch";
import useForbiddenWords from "../../hooks/useForbiddenWords";
import { getMenuAccess, useSession } from "../../hooks/useSession";

const ForbiddenWordList = () => {
  const location = useLocation();
  const incoming = location.state?.copilotDraft;
  const { member, loading: sessionLoading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, sessionLoading || checkingAccess);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = Number(searchParams.get("page")) || 1;  // 현재 페이지
  const size = Number(searchParams.get("size")) || 10;        // 페이지당 항목 수  
  const criParam = searchParams.get("criteria") || "";        // 검색 기준
  const keyParam = searchParams.get("keyword") || "";         // 검색 키워드

  // 금지어 훅을 조회(파라미터 넘겨서) 해서 data(목록, 총건수 등등)에 담아서 오고 loading true or false로 로딩중인지 확인
  const { data, loading, error } = useForbiddenWords(currentPage, size, criParam, keyParam);
  const { total, total_pages } = data; // data.total, data.total_page 이렇게 가져오는거하고 똑같음

  // 화면에 보여줄 페이지 개수 제한
  const pageSize = 5;
  const startPage = Math.floor((currentPage - 1) / pageSize) * pageSize + 1;
  const endPage = Math.min(startPage + pageSize - 1, total_pages);

  // 선택한 검색 조건과 입력한 검색어를 관리합니다
  // criteria: 검색 기준, keyword: 검색어
  // useState를 사용하여 searchForm 상태를 초기화합니다. 초기값은 URL 검색 매개변수에서 가져옵니다.
  // useState는 두 가지 값을 반환합니다. searchForm: 현재 검색 폼의 상태, setSearchForm: 상태를 변경하는 함수
  const [searchForm, setSearchForm] = useState({
    // 검색 타입, 검색어
    criteria: criParam,
    keyword: keyParam,
  });

  const { criteria, keyword } = searchForm;

  const onSearchChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    // 이벤트 발생 시 name과 value를 가져옴
    const { name, value } = e.target;
    // prev 이전 데이터 전부 가져와서 여기서 바뀐 값만 바꿔서 교체한다는 뜻
    setSearchForm((prev) => ({
      ...prev,        // 변경하기 전의 상태
      [name]: value,  // 이벤트가 발생한 요소의 이름에 해당하는 속성만 새 값으로 변경
    }));
  };

  // 검색 버튼 클릭 시 URL에 /exampe?page=1&size:10&criteria=tc&keyword=검색어 형태로 만들어줌
  const onSearchClick = () => {
    // 검색 조건을 URL 매개변수로 설정하는 내용
    setSearchParams({
      page: "1",
      size: String(size),
      criteria,
      keyword,
    });
  };

  
  const onPageChange = (newPage: number) => {
    setSearchParams({
      page: String(newPage),
      size: String(size),
      criteria,
      keyword,
    });
  };

  // 목록 맨 아래에서 페이지 누르면 새 목록의 처음부터 보이게 하는 목적
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [currentPage]);

  // return: 조건이 참이면 해당 JSX를 반환하고 컴포넌트의 나머지 렌더링 코드를 실행하지 않습니다.
  // <p>Loading...</p>: 로딩 중이라는 문구를 화면에 표시합니다. 이런 처리를 조건부 렌더링이라고 합니다.
  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        <span className="text-slate-600">금칙어 검색</span>
      </div>

      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">금지어 사전</h1>

          <p className="mt-2 text-slate-500">표준으로 사용할 수 없는 단어를 검색하세요.</p>
        </div>
          {isMaster && <Link to="/dict/forbiddenWord/write" className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700">
            ✍️ 등록
          </Link>}
      </div>

      <ForbiddenAiSearch key={location.key} initialQuery={incoming?.task === "forbidden" && typeof incoming.question === "string" ? incoming.question : ""} />

      {/* Search */}
      <div className="mb-6 flex gap-2">
        <select
          name="criteria"
          value={criteria}
          onChange={onSearchChange}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value={""}>논리명 + 물리명</option>
          <option value={"t"}>논리명</option>
          <option value={"w"}>물리명</option>
        </select>

        <div className="flex flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-indigo-500">
          <input
            name="keyword"
            type="text"
            placeholder="검색어를 입력하세요"
            value={keyword}
            onChange={onSearchChange}
            className="flex-1 px-4 py-3 text-sm outline-none"
          />

          <button
            className="px-5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            onClick={onSearchClick}
          >
            검색
          </button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-700" role="alert">{error}</p>}

      {/* Count */}
      <div className="mb-3 text-sm text-slate-500">
        전체 <span className="font-semibold text-slate-900">{total}</span>개의 금칙어
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
  <table className="w-full text-sm">
    <thead className="border-b border-slate-200 bg-slate-50">
      <tr>
        <th className="px-4 py-4 text-center font-semibold text-slate-500">
          번호
        </th>
        <th className="px-6 py-4 text-left font-semibold text-slate-500">
          논리명
        </th>
        <th className="px-6 py-4 text-left font-semibold text-slate-500">
          물리명
        </th>
        <th className="px-4 py-4 text-center font-semibold text-slate-500">
          작성일
        </th>
      </tr>
    </thead>

    <tbody className="divide-y divide-slate-100">
      {data.items.map((post, idx) => (
        <tr
          key={post.id}
          className="transition-colors hover:bg-indigo-50/50"
        >
          <td className="px-4 py-5 text-center tabular-nums text-slate-400">
            {total - (currentPage - 1) * size - idx}
          </td>

          <td className="px-6 py-5">
            {isMaster && post.can_edit ? <Link
              to={`/dict/forbiddenWord/${post.id}/edit`}
              className="font-medium text-slate-700 transition-colors hover:text-indigo-600"
            >
              {post.logical_nm}
            </Link> : <span className="font-medium text-slate-700" title={post.des}>{post.logical_nm}</span>}
          </td>

          <td className="px-6 py-5 font-mono text-slate-500">
            {post.physical_nm}
          </td>

          <td className="px-4 py-5 text-center whitespace-nowrap text-slate-400">
            {post.create_dt}
          </td>
        </tr>
      ))}

        {!error && data.items.length === 0 && (
          <tr>
            <td colSpan={4} className="px-6 py-16 text-center text-slate-400">
              조회된 금지어가 없습니다.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={total_pages}
        onPageChange={onPageChange}
        start={startPage}
        end={endPage}
      />
    </div>
  );
};

export default ForbiddenWordList;
