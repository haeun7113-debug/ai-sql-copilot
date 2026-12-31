import { useState, type ChangeEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Pagination from "../../components/Pagination";
import WordAiSearch from "../../components/WordAiSearch";
import useCommonCode from "../../hooks/useCommonCodes";
import useWords from "../../hooks/useWords";
import { getMenuAccess, useSession } from "../../hooks/useSession";

// useWords.ts의 useEffect 훅을 사용하여 서버에서 단어 리스트를 가져와서 뿌려야함.
// 가져오는 건 WordListResponse, loading
// 해야 하는것
// 전체 / 도메인 단어 / 일반 단어,     domain_yn 여부에 따라 useWords 훅 실행해 데이터 받아와서 화면에 그려주기
// TB_COMMON_CODE에서 데이터 받아와서 option에 존재하는 data_type 으로 보여주기
// data_type + 논리명/물리명 => 검색 => 해당하는 리스트만 다시 업데이트
// 이 작업 또한 useWords로 데이터 받아와서 업데이트
// data_type을 TB_COMMON_CODE에서 가져와서 구현해야하는데...
// 컬럼의 CODE_VAL을 다 가져와서 보여주면 될거 같음
// 만약 테이블에서 code_val이 unique 속성이 존재한다? => 해당 데이터 다 가져오면 됨
// 하지만 현재 우리 테이블은 unique 속성제약이 걸려있지 않음.
// 만약 code_val이 unique 속성이 아니다? => 중복 체크 후에 퓨어 데이터들만 모아서 가져오기
// ===> 현재 code_val은 pk => 타입별 검색 => code_id가 dtype인것만 가져오면 됨.
// 속성별 검색 => code_id가 nmtype
// 그럼 이 함수는 어디에다가 구현해야하지?
// 1. useWords에다가 구현하기 -> 2개의 함수를 짜서 2개를 export하기.
// 2. 새로운 훅을 만들어서 거기에다가 구현하고 WordList.tsx에서 url의 파라미터값이 변경될때마다 가져오기
// 3. 그러면 내가 특정 타입, 도메인 여부만 보고 싶다고 체크 한 후에 그에 해당하는 code_val만 가져와서 보여주는게 좋을까
// 아니면 그냥 처음 렌더링 될때만 보여주는게 좋을까
// 결론 : 처음 렌더링될때만 common_code 테이블의 값들을 가져오기
// 새로운 훅을 만들던지 여기에 새롭게 정의한 useCommonCodes 이름의 useEffect 함수 만들기 / 의존성은 [] 처리
// ==> 해당하는 api 만들어서 가져와야함. 프론트/서버 둘다
// ==> 필연적으로 단어 생성할때 common_code에 있는 타입만 선택 가능하도록 제약

type Domain_yn = "Y" | "N" | "";

const WordList = () => {
  const { member, loading: sessionLoading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, sessionLoading || checkingAccess);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = Number(searchParams.get("page")) || 1;
  const size = Number(searchParams.get("size")) || 10;
  const criParam = searchParams.get("criteria") || "";
  const keyParam = searchParams.get("keyword") || "";
  const dataParam = searchParams.get("data_type") || "";
  // domain_yn이 가져야 하는 값은 Domain_yn의 값들로 제한해버림
  const domainParam = (searchParams.get("domain_yn") || "") as Domain_yn;

  // useWords를 사용하기 위해 매개변수들 다 긁어와야함 => useSearchParams 이용!
  const { data, loading } = useWords(
    currentPage,
    size,
    criParam,
    keyParam,
    dataParam,
    domainParam,
  );

  // 화면단보여지는 페이지수 제한하기
  const { total, total_pages } = data;
  const pageSize = 10;
  const startPage = Math.floor((currentPage - 1) / pageSize) * pageSize + 1;
  const endPage = Math.min(startPage + pageSize - 1, total_pages);

  // 도메인 여부에 따라 보여주는거
  // 애초에 프론트에서 getWords 함수가 작동하면 도메인 여부에 따른 값들을 분류해서 서버에서 보내줌.
  // 프론트에서 버튼에 클릭해서 보내주기만 하면 되는 함수 같음
  // 어짜피 검색기능에 포함되어야함. 각각의 경우에도 검색이 되야만 하기 때문에
  // useState로 관리해야하는것들 : criteria, keyword, data_type, domain_yn
  const [searchForm, SetSearchForm] = useState({
    criteria: criParam,
    keyword: keyParam,
    data_type: dataParam,
    domain_yn: domainParam,
  });

  const { criteria, keyword, data_type, domain_yn } = searchForm;

  // common_code 테이블에서 값 가져와서 넣어두기
  const { commonCodeData } = useCommonCode();

  const onSelectDomainYN = (e: React.MouseEvent<HTMLInputElement>) => {
    const { name, value } = e.currentTarget; // 마우스가 클릭한 현재 타겟 선택

    setSearchParams({
      page: "1",
      size: String(size),
      criteria,
      keyword,
      data_type,
      domain_yn: value, // name은 똑같음 => domain_yn의 value만 url에 새로 업데이트
    });
    SetSearchForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const onHandleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    SetSearchForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // url의 params 변경되게 함 => useWords 다시 작동 => 재렌더링
  const onSearchClick = () => {
    setSearchParams({
      page: "1",
      size: String(size),
      criteria,
      keyword,
      data_type,
      domain_yn,
    });
  };

  // 검색 후에 초기화 버튼 구현
  // 타입, 논/물리명, 검색어 지우고 도메인 탭은 유지
  const onResetClick = () => {
    setSearchParams({
      page: "1",
      size: String(size),
      domain_yn,
    });
    SetSearchForm((prev) => ({
      ...prev,
      criteria: "",
      keyword: "",
      data_type: "",
    }));
  };

  const onPageChange = (newPage: number) => {
    setSearchParams({
      page: String(newPage),
      size: String(size),
      criteria,
      keyword,
      data_type,
      domain_yn,
    });
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        <span className="text-slate-600">표준 단어</span>
      </div>

      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">표준 단어 사전</h1>

          <p className="mt-2 text-slate-500">
            컬럼명을 만들 때 사용하는 표준 단어를 관리합니다.
          </p>
        </div>
        {isMaster && <Link
          to="/dict/words/write"
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          ➕ 단어 등록
        </Link>}
      </div>

      <WordAiSearch />

      {/* Tab : 전체 / 도메인 Y / 도메인 N */}
      <div className="mb-4 flex gap-2">
        <label
          className={`cursor-pointer rounded-lg border  px-4 py-2 text-sm font-medium  ${domain_yn === "" ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
        >
          <input
            type="radio"
            name="domain_yn"
            value=""
            className="hidden"
            onClick={onSelectDomainYN}
          />
          전체
        </label>

        <label
          className={`cursor-pointer rounded-lg border  px-4 py-2 text-sm font-medium  ${domain_yn === "Y" ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
        >
          <input
            type="radio"
            name="domain_yn"
            value="Y"
            className="hidden"
            onClick={onSelectDomainYN}
          />
          도메인 단어
        </label>

        <label
          className={`cursor-pointer rounded-lg border  px-4 py-2 text-sm font-medium  ${domain_yn === "N" ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
        >
          <input
            type="radio"
            name="domain_yn"
            value="N"
            className="hidden"
            onClick={onSelectDomainYN}
          />
          일반 단어
        </label>
      </div>

      {/* Search */}
      <div className="mb-6 flex gap-2">
        {/* 논리명/물리명 선택하는 부분 */}
        <select
          name="criteria"
          value={criteria}
          onChange={onHandleChange}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option key={""} value="">
            전체
          </option>
          {commonCodeData.nmType.map((code, idx) => (
            <option key={idx} value={code.code_val}>
              {code.code_nm}
            </option>
          ))}
        </select>

        {/* data_type 선택하는 부분 */}
        <select
          name="data_type"
          value={data_type}
          onChange={onHandleChange}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">전체 타입</option>
          {commonCodeData.dType.map((code, idx) => (
            <option key={idx} value={code.code_val}>
              {code.code_val}
            </option>
          ))}
        </select>

        <div className="flex flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-indigo-500">
          <input
            name="keyword"
            value={keyword}
            type="text"
            placeholder="검색어를 입력하세요"
            className="flex-1 px-4 py-3 text-sm outline-none"
            onChange={onHandleChange}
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
          onClick={onResetClick}
        >
          초기화
        </button>
      </div>

      {/* Count */}
      <div className="mb-3 text-sm text-slate-500">
        전체 <span className="font-semibold text-slate-900">{total}</span>개의 단어
      </div>

      {/* Table : 목록은 찾기용 (번호, 등록일, 사이즈 따로 보기는 상세에서) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full table-fixed text-sm">
          <thead className="whitespace-nowrap border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="w-20 px-6 py-4 text-center font-medium text-slate-500">
                번호
              </th>
              <th className="w-40 px-6 py-4 text-left font-medium text-slate-500">
                논리명
              </th>

              <th className="w-40 px-6 py-4 text-left font-medium text-slate-500">
                물리명
              </th>

              <th className="w-28 px-6 py-4 text-center font-medium text-slate-500">
                구분
              </th>

              <th className="w-44 px-6 py-4 text-center font-medium text-slate-500">
                타입
              </th>

              <th className="w-44 px-6 py-4 text-center font-medium text-slate-500">
                사이즈
              </th>

              <th className="px-6 py-4 text-left font-medium text-slate-500">설명</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {data.items.map((word, idx) => (
              <tr key={word.id} className="transition hover:bg-slate-50">
                <td className="px-6 py-5 text-center text-slate-400">
                  {total - (currentPage - 1) * size - idx}
                </td>
                <td className="px-6 py-5">
                  <Link
                    to={`/dict/words/${word.id}`}
                    className="font-medium text-slate-800 hover:text-indigo-600"
                  >
                    {word.logical_nm}
                  </Link>
                </td>

                <td className="px-6 py-5 font-mono text-slate-600">{word.physical_nm}</td>

                <td className="px-6 py-5 text-center">
                  <span className="whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600">
                    {word.domain_yn == "Y" ? "도메인" : "일반"}
                  </span>
                </td>

                <td className="px-6 py-5 text-center font-mono text-slate-500">
                  {word.data_type}
                </td>

                <td className="px-6 py-5 text-center font-mono text-slate-500">
                  {word.data_size}
                </td>

                <td className="truncate px-6 py-5 text-slate-500">{word.des}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination : 페이지 함수 만든 뒤 <Pagination /> 넣기 */}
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

export default WordList;
