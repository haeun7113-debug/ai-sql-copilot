// =====================================================================
// 공지사항 상세 화면  (주소 : /dict/notices/3   ← 3 은 글 번호)
//   - 제목, 작성자, 작성일(수정했으면 수정 시간도), 조회수, 내용
//   - 없는 글이면 안내 문구 + [목록으로]
//   - [이전글] [다음글]   [수정] [삭제]   [목록] [글쓰기]
// =====================================================================

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { formatDate } from "../../utils/formatDate";
import { BUTTON_BLUE, BUTTON_EMPTY, BUTTON_RED, BUTTON_WHITE } from "../../common/buttonStyles";
import { useSession } from "../../hooks/useSession";
import {
  NOTICE_PATH,
  WRITER_NAME,
  deleteNotice,
  getAdjacentNotices,
  getNotice,
  type Notice,
  type NoticeLink,
} from "../../apis/noticeApi";

const NoticeDetail = () => {
  const { member } = useSession();
  const isMaster = member?.auth === "M";
  const navigate = useNavigate();

  // 주소에서 글 번호 꺼내기 : /dict/notices/3 → id = "3"
  // (App.tsx 에서 path=":id" 로 정해 둔 이름)
  const { id } = useParams();

  // 수정 / 글쓰기 화면에서 돌아온 경우(취소 / 뒤로가기 / 수정 완료) → 조회수를 올리지 않음
  // ([수정] / [글쓰기] 버튼을 누를 때, 그리고 수정 완료 후 돌아올 때 state 에 skipViewCount 를 담아 둠)
  const location = useLocation();
  const skipViewCount = location.state?.skipViewCount === true;

  // ===================================================================
  // 1. 서버에서 글 내용 + 이전글/다음글 가져오기
  //    id 가 바뀌면(이전글/다음글로 이동하면) 다시 가져옴
  // ===================================================================
  const [notice, setNotice] = useState<Notice | null>(null); // null = 아직 못 가져옴
  const [prev, setPrev] = useState<NoticeLink>(null); // 이전글 (더 최신 글)
  const [next, setNext] = useState<NoticeLink>(null); // 다음글 (더 오래된 글)
  const [errorMessage, setErrorMessage] = useState(""); // 글을 못 가져왔을 때 안내 문구

  useEffect(() => {
    if (!id) return;

    // 응답이 오기 전에 다른 글로 이동하면, 늦게 도착한 이전 응답은 버림
    let ignore = false;

    const load = async () => {
      try {
        const result = await getNotice(id, !skipViewCount);
        if (ignore) return;
        setNotice(result);
        setErrorMessage("");
      } catch (error) {
        // 없는 글(404), 서버 꺼짐 등 → "불러오는 중" 에 멈추지 않고 안내 문구 표시
        if (!ignore) setErrorMessage(getErrorMessage(error));
        return;
      }

      // 이전글/다음글은 못 가져와도 본문은 그대로 보여줌
      try {
        const adjacent = await getAdjacentNotices(id);
        if (ignore) return;
        setPrev(adjacent.prev);
        setNext(adjacent.next);
      } catch (error) {
        console.log(error);
      }
    };
    load();

    return () => {
      ignore = true;
    };
    // skipViewCount 는 일부러 뺌 : [수정] / [글쓰기] 버튼에서 state 만 바꿀 때 다시 불러오지 않게
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ===================================================================
  // 2. 삭제
  //    [삭제] 버튼 → 화면 안 확인창이 열림 → 확인창의 [삭제] → 서버에서 삭제 → 목록으로
  //    (브라우저 기본 confirm() 창은 일부 브라우저에서 막혀서 직접 만든 확인창 사용)
  // ===================================================================
  const [showDeleteBox, setShowDeleteBox] = useState(false); // 확인창 열림 여부
  const [deleting, setDeleting] = useState(false); // 삭제 중이면 버튼 잠금

  const onDelete = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await deleteNotice(id);
      navigate(NOTICE_PATH); // 삭제 성공 → 목록 초기화면으로
    } catch (error) {
      alert(`삭제하지 못했습니다. ${getErrorMessage(error)}`);
      setShowDeleteBox(false);
    } finally {
      setDeleting(false);
    }
  };

  // ===================================================================
  // 3. 이전글 / 다음글 버튼
  // ===================================================================
  const moveTo = (target: NoticeLink, emptyMessage: string) => {
    if (!target) {
      alert(emptyMessage); // 이동할 글이 없으면 알림만
      return;
    }
    navigate(`${NOTICE_PATH}/${target.id}`);
  };

  // ===================================================================
  // 4. [수정] / [글쓰기] 버튼
  //    지금 보고 있는 상세 화면 기록에 "조회수 이미 셈" 표시를 남기고 수정 / 글쓰기 화면으로 이동
  //    → [취소] 나 뒤로가기로 이 글에 돌아와도 조회수가 다시 오르지 않음
  // ===================================================================
  const goWithoutViewCount = (path: string) => {
    navigate(location.pathname, { replace: true, state: { skipViewCount: true } });
    navigate(path);
  };

  // 글을 가져오지 못했으면 안내 문구 + [목록] 버튼
  if (errorMessage) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <p className="text-slate-500">{errorMessage}</p>
        <button type="button" onClick={() => navigate(NOTICE_PATH)} className={`mt-6 ${BUTTON_WHITE}`}>
          목록으로
        </button>
      </div>
    );
  }

  // 아직 글을 못 가져왔으면 안내 문구만
  if (!notice) {
    return <p>불러오는 중입니다...</p>;
  }

  // 수정된 글인지 : 수정 시간이 작성 시간보다 1초(1000ms) 넘게 뒤면 "수정됨"
  const isEdited =
    new Date(notice.updated_dt).getTime() - new Date(notice.created_dt).getTime() > 1000;

  // ===================================================================
  // 5. 화면 그리기
  // ===================================================================
  return (
    <div>
      {/* 제목 + 작성자 · 작성일 · 조회수 */}
      <div className="mb-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="break-words text-2xl font-bold text-slate-900">{notice.title}</h1>

        <div className="flex shrink-0 items-center gap-3 text-sm text-slate-400">
          <span className="font-medium text-slate-600">{WRITER_NAME}</span>
          {/* 작성일 + 수정한 글이면 옆에 수정 시간 */}
          <span>
            {formatDate(notice.created_dt, true)}
            {isEdited && (
              <span className="ml-1 text-xs text-indigo-500">
                (수정됨 · {formatDate(notice.updated_dt, true)})
              </span>
            )}
          </span>
          <span>조회 {notice.views}</span>
        </div>
      </div>

      {/* 내용 (whitespace-pre-wrap : 줄바꿈을 입력한 그대로 보여줌) */}
      <article className="min-h-80 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-white px-8 py-10 leading-8 text-slate-700">
        {notice.content}
      </article>

      {/* 아래 버튼들 : 왼쪽 / 가운데 / 오른쪽 */}
      <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        {/* 왼쪽 : 이전글 / 다음글 (없으면 흐리게) */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => moveTo(prev, "이전글이 없습니다.")}
            className={prev ? BUTTON_WHITE : BUTTON_EMPTY}
          >
            ‹ 이전글
          </button>
          <button
            type="button"
            onClick={() => moveTo(next, "다음글이 없습니다.")}
            className={next ? BUTTON_WHITE : BUTTON_EMPTY}
          >
            다음글 ›
          </button>
        </div>

        {/* 가운데 : 수정 / 삭제 */}
        {isMaster && <div className="flex gap-2">
          <button
            type="button"
            onClick={() => goWithoutViewCount(`${NOTICE_PATH}/${id}/edit`)}
            className={BUTTON_WHITE}
          >
            수정
          </button>
          <button type="button" onClick={() => setShowDeleteBox(true)} className={BUTTON_RED}>
            삭제
          </button>
        </div>}

        {/* 오른쪽 : 목록 / 글쓰기 */}
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate(NOTICE_PATH)} className={BUTTON_WHITE}>
            목록
          </button>
          {isMaster && <button
            type="button"
            onClick={() => goWithoutViewCount(`${NOTICE_PATH}/write`)}
            className={BUTTON_BLUE}
          >
            글쓰기
          </button>}
        </div>
      </div>

      {/* 삭제 확인창 : showDeleteBox 가 true 일 때만 보임 */}
      {showDeleteBox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">공지사항을 삭제할까요?</h2>
            <p className="mt-2 text-sm text-slate-500">삭제한 글은 되돌릴 수 없습니다.</p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteBox(false)}
                disabled={deleting}
                className={BUTTON_WHITE}
              >
                취소
              </button>
              <button
                type="button"
                onClick={onDelete}
                disabled={deleting}
                className="cursor-pointer rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-50"
              >
                {deleting ? "삭제 중..." : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoticeDetail;
