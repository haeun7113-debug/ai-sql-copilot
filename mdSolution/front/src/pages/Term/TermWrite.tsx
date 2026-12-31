import { Fragment, useEffect, useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getForbiddenWords } from "../../apis/forbiddenWordApi";
import { postTerm } from "../../apis/termApi";
import { getWords } from "../../apis/wordApi";
import { initialWordListResponse } from "../../hooks/useWords";
import { getMenuAccess, useSession } from "../../hooks/useSession";
import type { SearchStatusType, TermCreate } from "../../types/term";
import type { WordListResponse, WordResponse } from "../../types/word";
import { getDictErrorMessage } from "../../utils/getDictErrorMessage";
import CopilotPanel from "../../components/CopilotPanel";

// 서버 schemas/term.py 의 TERM_DESC_MAX_BYTES 와 같은 값 (DB 가 바이트 단위라 한글은 1글자 3바이트)
const TERM_DESC_MAX_BYTES = 300;

const TermWrite = () => {
  const { member, loading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, loading || checkingAccess);

  if (loading || checkingAccess) {
    return <p role="status">권한 확인 중…</p>;
  }
  if (!isMaster) {
    return (
      <section className="space-y-3">
        <h1 className="text-2xl font-bold">용어 등록은 마스터만 가능합니다</h1>
        <Link to="/dict/terms" className="text-indigo-600">용어 목록으로 이동</Link>
      </section>
    );
  }
  return <TermWriteForm />;
};

const TermWriteForm = () => {
  const navigate = useNavigate();
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  // 단어 검색한 결과를 기록
  const [searchResult, setSearchResult] = useState<WordListResponse>(
    initialWordListResponse,
  );
  const { items } = searchResult;

  const [loading, setLoading] = useState<boolean>(true);
  const [termDesc, setTermDesc] = useState(""); // 용어 설명칸

  // 처음 페이지 들어올때 단어 목록 50개 가져와서 보여주기, 의존성 ZERO
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await getWords(1, 50, "", "", "", "");
        setSearchResult(response);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // 단어 검색 결과를 보여주는 상태 설정.     평소 / 금지어 / 등록되지 않은 단어
  const [searchStatus, setSearchStatus] = useState<SearchStatusType>("idle");

  // 검색했던 검색어를 기억하기 -> 단어 검색 시 오류 안내 문구를 즉각적으로 관리하기 위해서
  const [lastSearchedKeyword, setLastSearchedKeyword] = useState("");

  // 클릭하면 getWords 실행 -> 금지어인지 한번 더 체크해줘야 함
  // 흐름 : 먼저 단어가 있는지 검사 (서버의 validity_check가 TB_WORD에 금지어 등록을 막음) -> 결과가 없으면 금지어 인지 체크해보기
  const onSearchClick = async () => {
    try {
      setLastSearchedKeyword(searchKeyword.trim()); // 가장 최근 검색어에 검색한 키워드 기억하기, 실제로 검색한 값을 기억해서 searchStatus 바꿔줘야 함
      const serverData = await getWords(1, 50, "", searchKeyword.trim(), "", "");
      setSearchResult(serverData); // 일단 검색결과가 빈 목록 데이터라도 기록
      if (serverData.items.length !== 0) {
        // 서버에서 검색 결과의 길이가 0 이 아님 -> 검색된 단어 있음
        setSearchStatus("idle");
      } else {
        const checkForbidden = await getForbiddenWords(1, 20, "", searchKeyword.trim());
        if (checkForbidden.items.length !== 0) {
          setSearchStatus("forbidden");
        } else {
          setSearchStatus("notFound");
        }
      }
    } catch (error) {
      console.log(error);
    }
  };

  // 선택된 단어들을 관리해야 함
  // 이미 서버에서 WordListResponse로 받아오고 거기서 단어 하나하나의 타입이 WordResponse임
  // 따라서 선택된 단어들은 WordResponse[] 형태로 관리하는게 편함 => map 쓰기 좋아서
  const [selectedWords, setSelectedWords] = useState<WordResponse[]>([]);

  const lastWord = selectedWords.at(-1); // 배열의 마지막 요소를 찾기

  // 단어 추가 버튼을 눌렀을때 추가되는 함수 만들어야 함
  // 추가 버튼을 누르면 해당 단어는 선택한 단어 항목에 들어감과 동시에 단어 목록이 다시 리뉴얼 되야함
  const onAddWord = async (word: WordResponse) => {
    setSelectedWords((prev) => [...prev, word]); // WordResponse[] 리스트에 밀어넣기
    setSearchKeyword(""); // 검색창 다시 빈칸으로
    setErrorMessage("");
    setSearchStatus("idle"); // 등록할때 검색상태를 평소 상태로 설정
    try {
      const serverData = await getWords(1, 50, "", "", "", ""); // 처음 단어 목록 다시 보여주기
      setSearchResult(serverData);
    } catch (error) {
      console.log(error);
    }
  };

  // 선택된 단어 하나하나 개별적으로 지우는 함수
  // 단어의 배열 인덱스를 매개변수로 받아서 setSelectedWords로 지워버리기
  const onDeselectWord = (word_idx: number) => {
    setSelectedWords((prev) => prev.filter((_, index) => index !== word_idx));
    setErrorMessage("");
  };

  // 선택된 단어의 논리명/물리명 미리보기, 선택된 단어의 byte 보여주기
  // selectedWords가 리스트안에 객체가 있는 형태가 map으로 새로운 배열 만들고 조인
  const selectedTermLogicalNm = selectedWords.map((word) => word.logical_nm).join("_");
  const termLogicalNmByteLength = new TextEncoder().encode(selectedTermLogicalNm).length;
  const selectedTermPhysicalNm = selectedWords.map((word) => word.physical_nm).join("_");
  const termPhysicalNmByteLength = selectedTermPhysicalNm.length;
  // 설명 바이트 길이 : 서버가 앞뒤 공백을 자르고 재니까 똑같이 trim 후 측정
  const termDescByteLength = new TextEncoder().encode(termDesc.trim()).length;

  const [errorMessage, setErrorMessage] = useState<string>("");

  // 등록 가능성 : 선택된 단어 1개 이상, 마지막 단어가 도메인, 설명 채워져야 함, 200바이트 이하여야 함
  const canRegister =
    selectedWords.length !== 0 &&
    lastWord?.domain_yn === "Y" &&
    termDesc.trim().length !== 0 &&
    termDescByteLength <= TERM_DESC_MAX_BYTES &&
    termLogicalNmByteLength <= 200 &&
    termPhysicalNmByteLength <= 200;

  // 등록 버튼 눌렀을때 용어 등록하기, 여기서 postTerm 사용하기
  const onSubmitTerm = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!canRegister) return;

    setErrorMessage("");

    const termParam: TermCreate = {
      word_ids: selectedWords.map((word) => word.id),
      term_desc: termDesc.trim(),
    };
    try {
      const serverData = await postTerm(termParam);
      if (serverData) {
        navigate("/dict/terms");
      }
    } catch (error) {
      const errorMessage = getDictErrorMessage(error);
      setErrorMessage(errorMessage);
    }
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">용어 등록</h1>
        <p className="mt-2 text-slate-500">
          단어를 순서대로 골라서 새로운 표준 용어를 만들어주세요
        </p>
      </div>

      <CopilotPanel task="term" title="AI 단어 조합 검토" placeholder="선택한 단어의 조합 순서와 설명 초안을 검토해줘"
        context={JSON.stringify({ selectedWords: selectedWords.map(({ logical_nm, physical_nm, domain_yn, data_type, data_size }) => ({ logical_nm, physical_nm, domain_yn, data_type, data_size })), description: termDesc }, null, 2)} />
      <form
        className="rounded-xl border border-slate-200 bg-white p-8"
        onSubmit={onSubmitTerm}
      >
        {/* 단어 고르기 */}
        <div>
          <label className="mb-2 block text-sm font-semibold">
            단어 선택 <span className="text-red-500">*</span>
          </label>

          {/* 단어 검색 */}
          <div className="flex gap-2">
            <input
              type="text"
              name="keyword"
              value={searchKeyword}
              placeholder="논리명 또는 물리명으로 단어 검색"
              onChange={(e) => {
                setSearchKeyword(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault(); // 하나의 Form 안에 있어서 Enter를 누르면 Form이 제출됨. 검색에서 Enter 막기
                  onSearchClick();
                }
              }}
              className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={onSearchClick}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              검색
            </button>
          </div>

          {/* 단어 목록 보여주기 */}
          <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full table-fixed text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-500">
                    논리명
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-500">
                    물리명
                  </th>
                  <th className="w-24 px-4 py-3 text-center font-medium text-slate-500">
                    구분
                  </th>
                  <th className="w-36 px-4 py-3 text-center font-medium text-slate-500">
                    타입
                  </th>
                  <th className="w-20 px-4 py-3" />
                </tr>
              </thead>

              {/* 검색한 단어가 "금지어"/"등록안된 단어"/"존재하는 단어" 일때 상태 나눠서 에러 메세지 보여줌 */}
              <tbody className="divide-y divide-slate-100">
                {/* 금지어 검색 : 단어 목록 대신 안내 문구 */}
                {searchStatus === "forbidden" && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium text-red-500">
                        '{lastSearchedKeyword}'은(는) 금지어예요.
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        다른 단어로 검색해주세요.
                      </p>
                    </td>
                  </tr>
                )}

                {/* 등록되지 않은 단어 검색 : 안내 문구 + 단어 등록 페이지로 이동 */}
                {searchStatus === "notFound" && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        '{lastSearchedKeyword}'은(는) 등록되지 않은 단어예요.
                      </p>
                      <Link
                        to="/dict/words/write"
                        className="mt-3 inline-block rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-600 transition hover:bg-indigo-100"
                      >
                        단어 등록하러 가기
                      </Link>
                    </td>
                  </tr>
                )}

                {/* 평소 : 단어 목록 */}
                {searchStatus === "idle" &&
                  items.map((item) => (
                    <tr key={item.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {item.logical_nm}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {item.physical_nm}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {/* 도메인 단어 => 인디고 배지, 일반 단어 => 회색 배지 */}
                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${item.domain_yn === "Y" ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-500"}`}
                        >
                          {item.domain_yn === "Y" ? "도메인" : "일반"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-slate-400">
                        {item.data_size
                          ? `${item.data_type}(${item.data_size})`
                          : `${item.data_type}`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onAddWord(item)}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-100 cursor-pointer"
                        >
                          추가
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 선택한 단어 : 고른 순서대로 → 로 이어서 보여주기 */}
        <div className="mt-6">
          <div className="mb-2 flex items-end justify-between">
            <label className="block text-sm font-semibold">선택한 단어</label>
            <button
              type="button"
              className="text-xs text-slate-400 hover:text-slate-600"
              onClick={() => {
                setSelectedWords([]);
                setErrorMessage("");
              }}
            >
              전체 지우기
            </button>
          </div>

          <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
            {selectedWords.map((selectedWord, idx) => {
              const isDomainLastWord =
                selectedWords.length === idx + 1 && selectedWord.domain_yn === "Y";
              return (
                <Fragment key={idx}>
                  {/* 화살표는 단어 사이에만 있어야 함 -> 단어 앞에 붙이고 첫 번째 일때만 빼기 */}
                  {idx !== 0 && <span className="text-slate-300">→</span>}
                  {/* 마지막 단어 = 도메인 단어 => 인디고 테두리로 강조 , isDomainLastWord로 구분*/}
                  <span
                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${isDomainLastWord ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white"}`}
                  >
                    <span
                      className={`font-medium ${isDomainLastWord ? "text-indigo-700" : "text-slate-800"}`}
                    >
                      {selectedWord.logical_nm}
                    </span>
                    <span
                      className={`font-mono text-xs ${isDomainLastWord ? "text-indigo-400" : "text-slate-400"}`}
                    >
                      {selectedWord.physical_nm}
                    </span>
                    <button
                      type="button"
                      className={`hover:text-red-500 ${isDomainLastWord ? "text-indigo-300" : "text-slate-300"}`}
                      onClick={() => onDeselectWord(idx)}
                    >
                      ✕
                    </button>
                  </span>
                </Fragment>
              );
            })}
            {selectedWords.length === 0 && (
              <span className="text-sm text-slate-400">
                위 목록에서 단어를 추가해주세요
              </span>
            )}
          </div>

          {/* 마지막 단어가 도메인이 아니면 안내문이 빨간색으로 바뀜 */}
          <p
            className={`mt-2 text-xs ${selectedWords.length !== 0 && lastWord?.domain_yn !== "Y" ? "text-red-500" : "text-slate-400"}`}
          >
            마지막 단어는 도메인 단어여야 해요 (타입·사이즈를 정해요)
          </p>
        </div>

        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold">용어 미리보기</label>

          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-5 text-sm">
            <div className="flex items-center py-3">
              <dt className="w-28 shrink-0 font-medium text-slate-500">논리명</dt>
              <dd className="flex-1 font-medium text-slate-800">
                {selectedTermLogicalNm}
              </dd>
              <dd className="text-xs text-slate-400">
                {termLogicalNmByteLength} / 200 byte
              </dd>
            </div>

            <div className="flex items-center py-3">
              <dt className="w-28 shrink-0 font-medium text-slate-500">물리명</dt>
              <dd className="flex-1 font-mono font-semibold text-slate-700">
                {selectedTermPhysicalNm}
              </dd>
              <dd className="text-xs text-slate-400">{termPhysicalNmByteLength} / 200</dd>
            </div>

            <div className="flex items-center py-3">
              <dt className="w-28 shrink-0 font-medium text-slate-500">데이터타입</dt>
              <dd className="flex-1 font-mono text-slate-700">
                {lastWord?.domain_yn === "Y" ? lastWord.data_type : "-"}
              </dd>
            </div>

            <div className="flex items-center py-3">
              <dt className="w-28 shrink-0 font-medium text-slate-500">사이즈</dt>
              <dd className="flex-1 font-mono text-slate-700">
                {lastWord?.domain_yn === "Y" && lastWord.data_size != null
                  ? lastWord.data_size
                  : "-"}
              </dd>
            </div>
          </dl>
        </div>

        {/* 용어 설명 */}
        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold">
            설명 <span className="text-red-500">*</span>
          </label>

          <textarea
            rows={4}
            name="term_desc"
            value={termDesc}
            onChange={(e) => {
              setTermDesc(e.target.value);
            }}
            placeholder="용어의 의미를 입력하세요"
            className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          {/* 에러 메시지 자리 (왼쪽) + 바이트 표시 (오른쪽) */}
          <div className="mt-2 flex h-4 items-center justify-between text-xs">
            <div>
              {termDesc.trim().length === 0 && (
                <p className="text-red-500">설명을 입력해주세요.</p>
              )}
              {termDescByteLength > TERM_DESC_MAX_BYTES && (
                <p className="text-red-500">
                  설명은 {TERM_DESC_MAX_BYTES}바이트를 넘을 수 없어요. (한글 약 100자)
                </p>
              )}
            </div>
            <span
              className={
                termDescByteLength > TERM_DESC_MAX_BYTES
                  ? "text-red-500"
                  : "text-slate-400"
              }
            >
              {termDescByteLength} / {TERM_DESC_MAX_BYTES} byte
            </span>
          </div>
        </div>

        {/* 서버 에러 (중복 용어 등) : 등록 버튼을 눌러야 생기는 에러라 버튼 바로 위에 박스로 표시 */}
        {errorMessage && (
          <div className="mt-6 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
              !
            </span>
            {errorMessage}
          </div>
        )}

        {/* Buttons */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
          <p className="text-xs text-slate-400">
            <span className="text-red-500">*</span> 표시는 필수 항목
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate("/dict/terms")}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
            >
              취소
            </button>

            {/* 단어를 안 골랐거나 마지막이 도메인 단어가 아니거나 설명이 비어있거나 200바이트 초과될 시 disabled => 회색 + 클릭 불가 스타일 */}
            <button
              type="submit"
              disabled={!canRegister}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:hover:bg-slate-300"
            >
              등록
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default TermWrite;
