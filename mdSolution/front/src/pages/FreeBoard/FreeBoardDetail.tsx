// =====================================================================
// 자유게시판 상세 화면  /dict/free-boards/3?page=1&size=10...
// ?뒤의 값은 목록에서 넘겨받은 페이지·검색 조건 → [목록] 버튼이 원래 페이지로 돌아갈 때 사용
// =====================================================================

import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import useFreeBoard from "../../hooks/useFreeBoard";
import { FREE_BOARD_PATH, deleteFreeBoard } from "../../apis/freeBoardApi";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { formatDate } from "../../utils/formatDate";
import { BUTTON_RED, BUTTON_WHITE } from "../../common/buttonStyles";

const FreeBoardDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // 주소의 글 번호
  const [searchParams] = useSearchParams();
  const listUrl = `${FREE_BOARD_PATH}?${searchParams.toString()}`;

  const { board, loading, error } = useFreeBoard(id);

  const onDelete = async () => {
    if (!id || !confirm("정말로 삭제하시겠습니까?")) return;
    try {
      await deleteFreeBoard(id);
      navigate(listUrl); // 삭제 후 보던 목록으로
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  if (loading) return <p>Loading...</p>;

  if (!board) {
    return (
      <div className="py-20 text-center">
        <p className="text-slate-500">{error || "게시글을 불러오지 못했습니다."}</p>
        <Link to={listUrl} className={`mt-6 inline-block ${BUTTON_WHITE}`}>
          목록으로
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        자유게시판 <span className="mx-2">/</span>
        <span className="text-slate-600">게시글</span>
      </div>

      <article className="rounded-xl border border-slate-200 bg-white">
        {/* 제목 + 작성 정보 */}
        <div className="border-b border-slate-200 px-8 py-7">
          {/* break-words : 띄어쓰기 없이 긴 글자(영어·숫자·URL)도 틀 안에서 줄바꿈 */}
          <h1 className="break-words text-2xl font-bold">{board.title}</h1>
          <div className="mt-4 flex items-center gap-4 text-sm text-slate-400">
            <span className="font-medium text-slate-600">{board.writer}</span>
            <span>{formatDate(board.created_dt, true)}</span>
            {/* 작성 시간과 수정 시간이 다르면 한 번 이상 수정된 글 */}
            {board.updated_dt !== board.created_dt && <span>(수정됨)</span>}
            <span>조회 {board.views}</span>
          </div>
        </div>

        {/* 내용 : whitespace-pre-line → 입력한 줄바꿈(\n)을 화면에서도 줄바꿈 */}
        {/*        break-words → 틀보다 긴 단어는 잘라서 다음 줄로 */}
        <div className="min-h-60 whitespace-pre-line break-words px-8 py-10 leading-8 text-slate-700">
          {board.content}
        </div>

        {/* 버튼 : 로그인 없는 게시판 → 누구나 수정·삭제 가능 */}
        <div className="flex justify-between border-t border-slate-200 px-8 py-5">
          <Link to={listUrl} className={BUTTON_WHITE}>
            목록
          </Link>

          <div className="flex gap-2">
            <button
              type="button"
              className={BUTTON_WHITE}
              onClick={() => navigate(`${FREE_BOARD_PATH}/${id}/edit?${searchParams.toString()}`)}
            >
              수정
            </button>
            <button type="button" className={BUTTON_RED} onClick={onDelete}>
              삭제
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};

export default FreeBoardDetail;
