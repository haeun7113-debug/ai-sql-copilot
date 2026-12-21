// =====================================================================
// 공지사항 목록 화면  (주소 : /dict/notices)
//   - 검색 (제목 / 내용)
//   - 한 번에 보여줄 글 개수 (5 / 10 / 20개)
//   - 페이지 이동 (< 이전  1 2 3 4 5  다음 >)
//   - [목록] [글쓰기] 버튼
// =====================================================================

import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  NOTICE_PATH,
  PAGE_SIZES,
  WRITER_NAME,
  getNotices,
  type NoticePage,
} from "../../apis/noticeApi";
import { BUTTON_BLUE, BUTTON_WHITE } from "../../common/buttonStyles";
import { useSession } from "../../hooks/useSession";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { formatDate } from "../../utils/formatDate";

// ---------------------------------------------------------------------
// 새로고침(F5)하면 초기화면으로
// 목록 화면에서 새로고침하면 주소의 ?page=3... 부분을 지워서 1페이지부터 보이게 함
// 컴포넌트 밖에 적었기 때문에 앱이 처음 켜질 때 딱 한 번만 실행됨
// ---------------------------------------------------------------------
const [navigationInfo] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
const isReload = navigationInfo?.type === "reload"; // 새로고침으로 열었나?
if (isReload && window.location.pathname === NOTICE_PATH && window.location.search) {
  window.history.replaceState(window.history.state, "", NOTICE_PATH);
}

const NoticeList = () => {
  const { member } = useSession();
  const navigate = useNavigate();

  // ===================================================================
  // 1. 주소(URL)에서 현재 상태 읽기
  //    예) /dict/notices?page=2&size=10&criteria=t&keyword=점검
  //    → 상태를 주소에 넣어 두면, 상세 화면에 갔다가 "뒤로가기" 해도 보던 페이지가 유지됨
  // ===================================================================
  const [searchParams, setSearchParams] = useSearchParams();
  // 주소창에 직접 이상한 값을 넣어도(page=-3, size=999 …) 서버에 보내기 전에 바로잡음

  // 페이지 번호 : 주소의 page 값을 숫자로 바꿈 (없으면 0)
  let page = Number(searchParams.get("page"));
  if (!Number.isInteger(page) || page < 1) {
    page = 1; // 없거나, 숫자가 아니거나, 소수이거나, 1보다 작으면 1페이지
  }

  // 몇 개씩 보기 : 5 / 10 / 20 중 하나가 아니면 10개씩
  let size = Number(searchParams.get("size"));
  if (!PAGE_SIZES.includes(size)) {
    size = 10;
  }

  const criteria = searchParams.get("criteria") || "t"; // 없으면 제목 검색
  const keyword = searchParams.get("keyword") || ""; // 없으면 검색 안 함

  // ===================================================================
  // 2. 검색 입력칸 (검색 버튼을 누르기 전까지는 주소에 반영하지 않음)
  // ===================================================================
  const [inputCriteria, setInputCriteria] = useState(criteria);
  const [inputKeyword, setInputKeyword] = useState(keyword);

  // 주소가 바뀌면 (상단 "공지사항" 메뉴 클릭, 뒤로가기 등) 입력칸도 주소 값으로 맞춤
  // 같은 화면 안에서 주소만 바뀌면 입력칸에 예전 검색어가 남아 있기 때문
  const [lastAddress, setLastAddress] = useState(searchParams.toString());
  if (lastAddress !== searchParams.toString()) {
    setLastAddress(searchParams.toString());
    setInputCriteria(criteria);
    setInputKeyword(keyword);
  }

  // ===================================================================
  // 3. 서버에서 목록 가져오기
  //    page, size, criteria, keyword 중 하나라도 바뀌면 다시 가져옴
  // ===================================================================
  const [data, setData] = useState<NoticePage>({ items: [], total: 0, total_pages: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(""); // 서버 오류 안내 문구

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const result = await getNotices(page, size, criteria, keyword);

        // 마지막 페이지보다 뒤에 있으면 (?page=99, 마지막 글 삭제 후 뒤로가기 등) 마지막 페이지로
        if (result.total_pages > 0 && page > result.total_pages) {
          setSearchParams(
            { page: String(result.total_pages), size: String(size), criteria, keyword },
            { replace: true }, // 뒤로가기 기록에 잘못된 주소를 남기지 않음
          );
          return;
        }

        setData(result);
        setErrorMessage("");
      } catch (error) {
        // 서버 오류를 "등록된 공지사항이 없습니다" 로 착각하지 않게 따로 표시
        setData({ items: [], total: 0, total_pages: 0 });
        setErrorMessage(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    };
    load();
    window.scrollTo({ top: 0 }); // 페이지를 넘기면 화면 맨 위로
  }, [page, size, criteria, keyword, setSearchParams]);

  // ===================================================================
  // 4. 버튼을 눌렀을 때 하는 일
  // ===================================================================

  // [목록] 버튼, 맨 위 제목 : 아무 조건 없는 초기화면으로
  const goToFirstScreen = () => {
    setInputCriteria("t");
    setInputKeyword("");
    setSearchParams({}); // 주소 → /dict/notices
  };

  // [검색] 버튼 (입력칸에서 Enter 를 눌러도 실행)
  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // form 기본 동작(새로고침) 막기
    setSearchParams({
      page: "1",
      size: String(size),
      criteria: inputCriteria,
      keyword: inputKeyword.trim(),
    });
  };

  // 페이지 이동 / 글 개수 변경 : 이미 검색한 조건(주소 값)은 그대로 두고 page, size 만 바꿈
  const moveTo = (newPage: number, newSize = size) => {
    setSearchParams({ page: String(newPage), size: String(newSize), criteria, keyword });
  };

  // ===================================================================
  // 5. 페이지 번호 계산 (번호는 5개씩 묶어서 보여줌)
  //    예) 7페이지에 있으면 → 6 7 8 9 10
  // ===================================================================
  const startPage = Math.floor((page - 1) / 5) * 5 + 1;
  const endPage = Math.min(startPage + 4, data.total_pages);
  const pageNumbers: number[] = [];
  for (let n = startPage; n <= endPage; n++) {
    pageNumbers.push(n);
  }

  // [목록] [글쓰기] 버튼 묶음 (위·아래 두 곳에서 똑같이 사용)
  const listAndWriteButtons = (
    <div className="flex shrink-0 gap-2">
      <button type="button" onClick={goToFirstScreen} className={BUTTON_WHITE}>
        목록
      </button>
      {member?.auth === "M" && <button type="button" onClick={() => navigate(`${NOTICE_PATH}/write`)} className={BUTTON_BLUE}>
        글쓰기
      </button>}
    </div>
  );

  // ===================================================================
  // 6. 화면 그리기
  // ===================================================================
  return (
    <div>
      {/* 맨 위 제목 : 누르면 초기화면 */}
      <h1 className="mb-6">
        <button
          type="button"
          onClick={goToFirstScreen}
          className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5 text-left hover:border-indigo-200"
        >
          <span className="text-3xl">📢</span>
          <span>
            <span className="block text-2xl font-bold text-slate-900">공지사항 게시판</span>
            <span className="mt-1 block text-sm font-normal text-slate-500">
              새로운 소식과 안내를 확인하세요.
            </span>
          </span>
        </button>
      </h1>

      {/* 검색 줄 + [목록][글쓰기] */}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form onSubmit={onSearch} className="flex flex-1 gap-2 md:max-w-xl">
          {/* 검색 조건 : 제목 / 내용 */}
          <select
            value={inputCriteria}
            onChange={(e) => setInputCriteria(e.target.value)}
            className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold"
          >
            <option value="t">제목</option>
            <option value="c">내용</option>
          </select>

          {/* 검색어 */}
          <input
            type="text"
            value={inputKeyword}
            onChange={(e) => setInputKeyword(e.target.value)}
            placeholder={inputCriteria === "t" ? "제목으로 검색" : "내용으로 검색"}
            className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-4 text-sm outline-none focus:border-indigo-500"
          />

          <button type="submit" className={BUTTON_WHITE}>
            검색
          </button>
        </form>

        {listAndWriteButtons}
      </div>

      {/* 전체 개수 + 몇 개씩 보기 */}
      <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
        <div>
          {keyword && (
            <span className="mr-2 text-indigo-600">
              {criteria === "t" ? "제목" : "내용"} '{keyword}' 검색 결과
            </span>
          )}
          전체 <b className="text-slate-900">{data.total}</b>개
        </div>

        <select
          value={size}
          onChange={(e) => moveTo(1, Number(e.target.value))} // 개수를 바꾸면 1페이지부터
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}개씩 보기
            </option>
          ))}
        </select>
      </div>

      {/* 글 목록 표 */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="w-20 px-4 py-4">번호</th>
              <th className="px-4 py-4 text-left">제목</th>
              <th className="hidden w-28 px-4 py-4 sm:table-cell">작성자</th>
              <th className="w-32 px-4 py-4">작성일</th>
              <th className="hidden w-20 px-4 py-4 sm:table-cell">조회</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {/* 경우 1 : 불러오는 중 */}
            {loading && (
              <tr>
                <td colSpan={5} className="py-16 text-center text-slate-400">
                  불러오는 중입니다...
                </td>
              </tr>
            )}

            {/* 경우 2 : 서버 오류 */}
            {!loading && errorMessage && (
              <tr>
                <td colSpan={5} className="py-16 text-center text-red-500">
                  목록을 불러오지 못했습니다. {errorMessage}
                </td>
              </tr>
            )}

            {/* 경우 3 : 글이 하나도 없음 */}
            {!loading && !errorMessage && data.items.length === 0 && (
              <tr>
                <td colSpan={5} className="py-16 text-center text-slate-400">
                  {keyword ? "검색 결과가 없습니다." : "등록된 공지사항이 없습니다."}
                </td>
              </tr>
            )}

            {/* 경우 4 : 글 목록 */}
            {!loading &&
              data.items.map((notice, index) => (
                <tr key={notice.id} className="hover:bg-slate-50">
                  {/* 화면용 번호 : 전체 개수에서 거꾸로 셈 (최신 글이 가장 큰 번호) */}
                  <td className="px-4 py-4 text-center text-slate-400">
                    {data.total - (page - 1) * size - index}
                  </td>
                  <td className="max-w-0 px-4 py-4">
                    <Link
                      to={`${NOTICE_PATH}/${notice.id}`}
                      className="block truncate font-medium text-slate-800 hover:text-indigo-600"
                    >
                      {notice.title}
                    </Link>
                  </td>
                  <td className="hidden px-4 py-4 text-center text-slate-500 sm:table-cell">
                    {WRITER_NAME}
                  </td>
                  <td className="px-4 py-4 text-center text-slate-400">
                    {formatDate(notice.created_dt)}
                  </td>
                  <td className="hidden px-4 py-4 text-center text-slate-400 sm:table-cell">
                    {notice.views}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* 아래쪽 : 페이지 번호 + [목록][글쓰기] */}
      <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <div className="hidden w-40 sm:block" /> {/* 페이지 번호를 가운데로 보내기 위한 빈칸 */}

        {data.total_pages > 1 && (
          <nav className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveTo(page - 1)}
              disabled={page === 1} // 1페이지면 누를 수 없음
              className={PAGE_BUTTON}
            >
              ‹ 이전
            </button>

            {pageNumbers.map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => moveTo(n)}
                className={n === page ? PAGE_BUTTON_NOW : PAGE_BUTTON}
              >
                {n}
              </button>
            ))}

            <button
              type="button"
              onClick={() => moveTo(page + 1)}
              disabled={page === data.total_pages} // 마지막 페이지면 누를 수 없음
              className={PAGE_BUTTON}
            >
              다음 ›
            </button>
          </nav>
        )}

        {listAndWriteButtons}
      </div>
    </div>
  );
};

// 페이지 번호 버튼 모양 (지금 보고 있는 페이지는 남색)
const PAGE_BUTTON =
  "cursor-pointer rounded-lg px-2.5 py-1.5 text-sm text-slate-500 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30";
const PAGE_BUTTON_NOW = "cursor-pointer rounded-lg px-2.5 py-1.5 text-sm bg-indigo-600 text-white";

export default NoticeList;
