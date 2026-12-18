// 버튼 모양 (Tailwind class 를 이름 붙여 저장, 공지사항·자유게시판이 함께 사용)
//    <button className={BUTTON_WHITE}> 처럼 사용
const BUTTON_BASE = "cursor-pointer rounded-lg px-4 py-2 text-sm font-medium";

// 흰 버튼 : 목록, 검색, 수정, 취소, 이전글/다음글
export const BUTTON_WHITE = `${BUTTON_BASE} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
// 남색 버튼 : 글쓰기, 저장
export const BUTTON_BLUE = `${BUTTON_BASE} bg-indigo-600 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50`;
// 흐린 버튼 : 이동할 글이 없는 이전글/다음글
export const BUTTON_EMPTY = `${BUTTON_BASE} border border-slate-200 bg-white text-slate-300`;
// 빨간 버튼 : 삭제
export const BUTTON_RED = `${BUTTON_BASE} border border-red-200 bg-white text-red-500 hover:bg-red-50`;
