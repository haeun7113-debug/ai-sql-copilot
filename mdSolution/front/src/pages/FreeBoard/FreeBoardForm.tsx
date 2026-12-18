// =====================================================================
// 자유게시판 글쓰기 / 수정 화면  (한 파일로 두 화면을 처리)
//   글쓰기 : /dict/free-boards/write  → 주소에 글 번호(id)가 없음
//   수정   : /dict/free-boards/3/edit → 주소에 글 번호(id = "3")가 있음
// =====================================================================

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  FREE_BOARD_PATH,
  createFreeBoard,
  getFreeBoard,
  updateFreeBoard,
} from "../../apis/freeBoardApi";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BUTTON_BLUE, BUTTON_WHITE } from "../../common/buttonStyles";

// 글자 수 제한 (서버 schemas/free_board.py 와 같은 값 → 서버도 똑같이 검사함)
const TITLE_MAX = 200;
const WRITER_MAX = 50;
const CONTENT_MAX = 10000;

const FreeBoardForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // 주소에 id 가 있으면 수정, 없으면 글쓰기
  const { id } = useParams();
  const isEdit = id !== undefined;

  // 돌아갈 화면 : 수정 → 그 글 상세, 글쓰기 → 목록
  const backUrl = isEdit ? `${FREE_BOARD_PATH}/${id}?${searchParams.toString()}` : FREE_BOARD_PATH;

  // 이전 화면으로 돌아가기
  // location.key 가 "default" → 이 사이트에서 처음 연 화면 (주소를 직접 입력·새 탭)
  //   → 뒤로가기(-1)를 하면 사이트 밖으로 나가므로, 정해진 주소로 이동
  // replace : 지금 화면(글쓰기/수정)을 방문 기록에서 바꿔치기 → 뒤로가기로 다시 오지 않게
  const location = useLocation();
  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(backUrl, { replace: true });
  };

  // ===================================================================
  // 1. 입력칸 값
  // ===================================================================
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [writer, setWriter] = useState(""); // 로그인이 없어서 작성자 이름을 직접 입력받음
  const [saving, setSaving] = useState(false); // 저장 중이면 버튼을 잠가서 두 번 저장되지 않게

  // ===================================================================
  // 2. 수정일 때만 : 기존 글을 가져와서 입력칸에 채워 넣기
  // ===================================================================
  useEffect(() => {
    if (!id) return;

    const load = async () => {
      try {
        const board = await getFreeBoard(id, false); // false : 불러오기만 → 조회수 그대로
        setTitle(board.title);
        setContent(board.content);
        setWriter(board.writer);
      } catch (error) {
        alert(getErrorMessage(error));
        navigate(FREE_BOARD_PATH, { replace: true }); // 없는 글 → 빈 수정 화면에 남지 않고 목록으로
      }
    };
    load();
  }, [id, navigate]);

  // ===================================================================
  // 3. [작성] / [수정] 버튼
  // ===================================================================
  const onSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // 빈칸 검사 (trim : 앞뒤 공백 제거 → 공백만 입력해도 빈칸으로 봄)
    if (!writer.trim() || !title.trim() || !content.trim()) {
      alert("작성자, 제목, 내용을 모두 입력해주세요");
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateFreeBoard(id, { title, content, writer });
        goBack(); // 수정 완료 → 그 글 상세로 (상세 화면이 고친 내용을 다시 불러옴)
      } else {
        await createFreeBoard({ title, content, writer });
        // 작성 완료 → 목록 1페이지 (새 글이 맨 위), 뒤로가기로 글쓰기 화면에 다시 오지 않게 replace
        navigate(FREE_BOARD_PATH, { replace: true });
      }
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // ===================================================================
  // 4. 화면 그리기
  // ===================================================================
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">게시글 {isEdit ? "수정" : "작성"}</h1>
        <p className="mt-2 text-slate-500">
          {isEdit ? "게시글을 수정해주세요" : "새로운 게시글을 작성해주세요"}
        </p>
      </div>

      <form onSubmit={onSave} className="rounded-xl border border-slate-200 bg-white p-8">
        <label className="mb-2 block text-sm font-semibold">작성자</label>
        <input
          type="text"
          value={writer}
          maxLength={WRITER_MAX}
          onChange={(e) => setWriter(e.target.value)}
          placeholder="이름을 입력하세요"
          className="w-60 rounded-lg border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500"
        />

        <label className="mt-6 mb-2 block text-sm font-semibold">제목</label>
        <input
          type="text"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="제목을 입력하세요"
          className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500"
        />

        <label className="mt-6 mb-2 block text-sm font-semibold">내용</label>
        <textarea
          rows={10}
          value={content}
          maxLength={CONTENT_MAX}
          onChange={(e) => setContent(e.target.value)}
          placeholder="내용을 입력하세요"
          className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500"
        />

        <div className="mt-8 flex justify-end gap-2">
          <button type="button" onClick={goBack} className={BUTTON_WHITE}>
            취소
          </button>
          <button type="submit" disabled={saving} className={BUTTON_BLUE}>
            {saving ? "저장 중..." : isEdit ? "수정" : "작성"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FreeBoardForm;
