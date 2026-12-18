// =====================================================================
// 자유게시판 목록 화면  /dict/free-boards?page=1&size=10&criteria=tc&keyword=&sort=latest
// 페이지·검색·정렬 조건을 주소(?뒤)에 저장 → 새로고침해도, 상세에서 돌아와도 그대로 유지
// =====================================================================

import { useEffect, type ChangeEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Pagination from "../../components/Pagination";
import useFreeBoards from "../../hooks/useFreeBoards";
import { getViewedKey } from "../../hooks/useFreeBoard";
import { FREE_BOARD_PATH } from "../../apis/freeBoardApi";
import { formatDate } from "../../utils/formatDate";
import { BUTTON_BLUE } from "../../common/buttonStyles";
import type { FreeBoardSort } from "../../types/freeBoard";

const FreeBoardList = () => {
  // ===================================================================
  // 1. 주소에서 페이지·검색 조건 꺼내기 (없으면 기본값)
  // ===================================================================
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = Number(searchParams.get("page")) || 1;
  const size = Number(searchParams.get("size")) || 10;
  const criParam = searchParams.get("criteria") || "tc";
  const keyParam = searchParams.get("keyword") || "";
  // 주소에 sort=views 가 있을 때만 조회순, 그 밖에는 모두 최신순
  const sortParam: FreeBoardSort = searchParams.get("sort") === "views" ? "views" : "latest";

  const { data, loading, error } = useFreeBoards(currentPage, size, criParam, keyParam, sortParam);
  const { total, total_pages } = data;

  // 없는 페이지에 있으면 → 남아 있는 마지막 페이지로
  // (예: 마지막 페이지의 마지막 글을 지우고 목록으로 돌아왔을 때)
  // replace : 방문 기록을 늘리지 않음 → 뒤로가기에 없는 페이지가 남지 않게
  useEffect(() => {
    if (!loading && total_pages > 0 && currentPage > total_pages) {
      setSearchParams(
        {
          page: String(total_pages),
          size: String(size),
          criteria: criParam,
          keyword: keyParam,
          sort: sortParam,
        },
        { replace: true },
      );
    }
  }, [loading, currentPage, total_pages, size, criParam, keyParam, sortParam, setSearchParams]);

  // 페이지 번호는 5개씩 묶어서 보여주기 (1~5, 6~10 ...)
  const pageGroup = 5;
  const startPage = Math.floor((currentPage - 1) / pageGroup) * pageGroup + 1;
  const endPage = Math.min(startPage + pageGroup - 1, total_pages);

  // ===================================================================
  // 2. 검색 입력칸 (검색 버튼을 누르기 전까지는 주소에 반영하지 않음)
  //    입력칸 값은 state 로 들고 있지 않고, [검색]을 누를 때 form 에서 바로 꺼냄
  //    → 아래 <form key=...> 덕분에 주소의 검색 조건이 바뀌면 입력칸도 같이 바뀜
  // ===================================================================

  // 검색 → 1페이지부터 다시
  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // form 기본 동작(새로고침) 막기 → 엔터로도 검색 가능
    const form = new FormData(e.currentTarget); // name="criteria", name="keyword" 칸의 값
    setSearchParams({
      page: "1",
      size: String(size),
      criteria: String(form.get("criteria")),
      keyword: String(form.get("keyword")),
      sort: sortParam,
    });
  };

  const onPageChange = (newPage: number) => {
    setSearchParams({
      page: String(newPage),
      size: String(size),
      criteria: criParam,
      keyword: keyParam,
      sort: sortParam,
    });
    window.scrollTo({ top: 0, behavior: "smooth" }); // 새 페이지는 맨 위부터 보이게
  };

  // 정렬 바꾸기 → 지금 검색 조건은 그대로, 1페이지부터 다시
  const onSortChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSearchParams({
      page: "1",
      size: String(size),
      criteria: criParam,
      keyword: keyParam,
      sort: e.target.value,
    });
  };

  // 화면 번호 : 최신순은 큰 번호부터 거꾸로, 조회순은 1위부터 차례로(순위)
  const rowNumber = (idx: number) =>
    sortParam === "views" ? (currentPage - 1) * size + idx + 1 : total - (currentPage - 1) * size - idx;

  // 상세 화면에 갔다가 [목록]으로 돌아올 때 지금 페이지·검색어를 기억하려고 같이 넘김
  const listQuery = searchParams.toString();

  // ===================================================================
  // 3. 화면 그리기
  // ===================================================================
  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        <span className="text-slate-600">자유게시판</span>
      </div>

      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">자유게시판</h1>
          <p className="mt-2 text-slate-500">다양한 이야기를 자유롭게 나눠보세요.</p>
        </div>
        {/* 로그인 없는 게시판 → 누구나 글쓰기 가능 */}
        <Link to={`${FREE_BOARD_PATH}/write`} className={BUTTON_BLUE}>
          ✍️ 글쓰기
        </Link>
      </div>

      {/* 검색 */}
      {/* key : 주소의 검색 조건이 바뀌면(상단 메뉴 클릭, 뒤로가기 등) form 을 새로 그림 → 입력칸이 주소 값으로 다시 채워짐 */}
      <form key={`${criParam}|${keyParam}`} onSubmit={onSearch} className="mb-6 flex gap-2">
        <select
          name="criteria"
          defaultValue={criParam}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value="tc">제목 + 내용</option>
          <option value="t">제목</option>
          <option value="c">내용</option>
          <option value="w">작성자</option>
        </select>

        <div className="flex flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-indigo-500">
          <input
            name="keyword"
            type="text"
            placeholder="검색어를 입력하세요"
            defaultValue={keyParam}
            className="flex-1 px-4 py-3 text-sm outline-none"
          />
          <button type="submit" className="px-5 text-sm font-medium text-slate-600 hover:bg-slate-50">
            검색
          </button>
        </div>
      </form>

      <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
        <span>
          전체 <span className="font-semibold text-slate-900">{total}</span>개의 게시글
        </span>

        {/* 정렬 */}
        <select
          value={sortParam}
          onChange={onSortChange}
          aria-label="정렬"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        >
          <option value="latest">최신순</option>
          <option value="views">조회순</option>
        </select>
      </div>

      {/* 목록 표 : table-fixed → 칸 너비를 제목줄(th) 기준으로 고정, 긴 글자가 있어도 표가 늘어나지 않음 */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full table-fixed text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="w-20 px-6 py-4 text-center font-medium text-slate-500">번호</th>
              <th className="px-6 py-4 text-left font-medium text-slate-500">제목</th>
              <th className="w-32 px-6 py-4 text-center font-medium text-slate-500">작성자</th>
              <th className="w-32 px-6 py-4 text-center font-medium text-slate-500">작성일</th>
              <th className="w-24 px-6 py-4 text-center font-medium text-slate-500">조회</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center text-slate-400">
                  불러오는 중...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center text-red-500">
                  {error}
                </td>
              </tr>
            ) : data.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center text-slate-400">
                  게시글이 없습니다.
                </td>
              </tr>
            ) : (
              data.items.map((post, idx) => (
                <tr key={post.id} className="transition hover:bg-slate-50">
                  {/* 화면 번호 (DB id 와 달라도 괜찮음) */}
                  <td className="px-6 py-5 text-center text-slate-400">{rowNumber(idx)}</td>
                  {/* truncate : 칸보다 긴 글자는 한 줄로 자르고 "..." 표시, 마우스를 올리면(title) 전체 보기 */}
                  {/* pr-2 : 제목 끝 ~ 작성자 칸 사이 간격 8px */}
                  <td className="py-5 pl-6 pr-2">
                    <Link
                      to={`${FREE_BOARD_PATH}/${post.id}?${listQuery}`}
                      title={post.title}
                      // 읽었던 글이어도 목록에서 다시 누르면 조회수 +1 ("봤음" 기록을 지우고 이동)
                      onClick={() => sessionStorage.removeItem(getViewedKey(post.id))}
                      className="block truncate font-medium text-slate-800 hover:text-indigo-600"
                    >
                      {post.title}
                    </Link>
                  </td>
                  <td className="truncate px-6 py-5 text-center text-slate-500" title={post.writer}>
                    {post.writer}
                  </td>
                  <td className="px-6 py-5 text-center text-slate-400">{formatDate(post.created_dt)}</td>
                  <td className="px-6 py-5 text-center text-slate-400">{post.views}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <Pagination
          currentPage={currentPage}
          totalPages={total_pages}
          onPageChange={onPageChange}
          start={startPage}
          end={endPage}
          showGroupButtons
          groupSize={pageGroup}
        />
      </div>
    </div>
  );
};

export default FreeBoardList;
