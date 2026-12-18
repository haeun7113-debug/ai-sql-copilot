// =====================================================================
// 공지사항 글쓰기 / 수정 화면  (한 파일로 두 화면을 처리)
//   글쓰기 : /dict/notices/write      → 주소에 글 번호(id)가 없음
//   수정   : /dict/notices/3/edit     → 주소에 글 번호(id = "3")가 있음
// =====================================================================

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BUTTON_BLUE, BUTTON_WHITE } from "../../common/buttonStyles";
import {
  CONTENT_MAX_LENGTH,
  NOTICE_PATH,
  TITLE_MAX_LENGTH,
  createNotice,
  getNotice,
  updateNotice,
} from "../../apis/noticeApi";

const NoticeForm = () => {
  const navigate = useNavigate();

  // 주소에 id 가 있으면 수정, 없으면 글쓰기
  const { id } = useParams();
  const isEdit = id !== undefined;

  // ===================================================================
  // 1. 입력칸 값
  // ===================================================================
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false); // 저장 중이면 버튼을 잠가서 두 번 저장되지 않게

  // 글자 수 (Array.from : 이모지도 1자로 셈 → 서버(파이썬 len)와 같은 기준)
  const titleLength = Array.from(title).length;
  const contentLength = Array.from(content).length;

  // 제한을 넘었으면 안내 문구를 빨갛게 보여주고 [작성] / [수정] 버튼을 잠금
  const titleOver = titleLength > TITLE_MAX_LENGTH;
  const contentOver = contentLength > CONTENT_MAX_LENGTH;

  // ===================================================================
  // 2. 수정일 때만 : 기존 글을 가져와서 입력칸에 채워 넣기
  // ===================================================================
  useEffect(() => {
    if (!id) return; // 글쓰기면 할 일 없음

    const load = async () => {
      try {
        const notice = await getNotice(id, false); // false : 불러오기만 하므로 조회수는 올리지 않음
        setTitle(notice.title);
        setContent(notice.content);
      } catch (error) {
        // 없는 글이면 빈 입력칸에 남겨 두지 않고 목록으로
        alert(getErrorMessage(error));
        navigate(NOTICE_PATH);
      }
    };
    load();
  }, [id, navigate]);

  // ===================================================================
  // 3. [작성] / [수정] 버튼
  // ===================================================================
  const onSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // form 기본 동작(새로고침) 막기

    // trim : 앞뒤 공백 제거 → 공백만 입력해도 빈칸으로 보고, 저장할 때도 공백을 뺀 값으로
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    // 빈칸 검사
    if (!trimmedTitle || !trimmedContent) {
      alert("제목과 내용을 입력해주세요");
      return;
    }

    // 글자 수 검사 (버튼이 잠겨 있어도 한 번 더 확인)
    if (titleOver) {
      alert(`제목은 ${TITLE_MAX_LENGTH.toLocaleString()}자까지 입력할 수 있습니다.`);
      return;
    }
    if (contentOver) {
      alert(`내용은 ${CONTENT_MAX_LENGTH.toLocaleString()}자까지 입력할 수 있습니다.`);
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateNotice(id, trimmedTitle, trimmedContent);
        // 수정 완료 → 그 글의 상세 화면으로 (조회수는 올리지 않음)
        // replace : 수정 화면 기록을 상세 화면으로 바꿔서, 뒤로가기 때 수정 화면이 다시 나오지 않게
        navigate(`${NOTICE_PATH}/${id}`, { replace: true, state: { skipViewCount: true } });
      } else {
        await createNotice(trimmedTitle, trimmedContent);
        navigate(NOTICE_PATH); // 작성 완료 → 목록으로 (새 글이 맨 위)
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
        <h1 className="text-3xl font-bold">공지사항 {isEdit ? "수정" : "작성"}</h1>
        <p className="mt-2 text-slate-500">
          {isEdit ? "공지사항을 수정해주세요" : "새로운 공지사항을 작성해주세요"}
        </p>
      </div>

      <form onSubmit={onSave} className="rounded-xl border border-slate-200 bg-white p-8">
        {/* 제목 (htmlFor ↔ id : 라벨을 눌러도 입력칸으로 커서 이동) */}
        {/* maxLength 로 잘라내지 않고 그대로 입력받은 뒤, 제한(200자)을 넘으면 안내 문구 + 저장 막기 */}
        <label htmlFor="notice-title" className="mb-2 block text-sm font-semibold">
          제목
        </label>
        <input
          id="notice-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="제목을 입력하세요"
          className={`w-full rounded-lg border px-4 py-3 outline-none ${
            titleOver ? "border-red-400 focus:border-red-500" : "border-slate-200 focus:border-indigo-500"
          }`}
        />
        <LengthGuide label="제목" length={titleLength} max={TITLE_MAX_LENGTH} />

        {/* 내용 (제한 10000자) */}
        <label htmlFor="notice-content" className="mt-6 mb-2 block text-sm font-semibold">
          내용
        </label>
        <textarea
          id="notice-content"
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="내용을 입력하세요"
          className={`w-full resize-none rounded-lg border px-4 py-3 outline-none ${
            contentOver ? "border-red-400 focus:border-red-500" : "border-slate-200 focus:border-indigo-500"
          }`}
        />
        <LengthGuide label="내용" length={contentLength} max={CONTENT_MAX_LENGTH} />

        {/* 버튼 */}
        <div className="mt-8 flex justify-end gap-2">
          {/* navigate(-1) : 브라우저 뒤로가기와 같음 */}
          <button type="button" onClick={() => navigate(-1)} className={BUTTON_WHITE}>
            취소
          </button>
          <button type="submit" disabled={saving || titleOver || contentOver} className={BUTTON_BLUE}>
            {saving ? "저장 중..." : isEdit ? "수정" : "작성"}
          </button>
        </div>
      </form>
    </div>
  );
};

// =====================================================================
// 입력칸 아래 안내 문구 + 글자 수
//   제한 이내 : (회색) 최대 200자까지 입력할 수 있습니다.        12 / 200자
//   제한 초과 : (빨강) 제목은 200자까지 입력할 수 있습니다. 5자를 줄여주세요.   205 / 200자
// =====================================================================
const LengthGuide = ({ label, length, max }: { label: string; length: number; max: number }) => {
  const over = length > max;

  return (
    <div className={`mt-1 flex justify-between gap-4 text-xs ${over ? "text-red-500" : "text-slate-400"}`}>
      <p>
        {over
          ? `${label}은 ${max.toLocaleString()}자까지 입력할 수 있습니다. ${(length - max).toLocaleString()}자를 줄여주세요.`
          : `최대 ${max.toLocaleString()}자까지 입력할 수 있습니다.`}
      </p>
      <p className="shrink-0">
        {length.toLocaleString()} / {max.toLocaleString()}자
      </p>
    </div>
  );
};

export default NoticeForm;
