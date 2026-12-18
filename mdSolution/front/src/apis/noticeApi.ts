// =====================================================================
// 공지사항 "데이터" 파일
// 화면(tsx)이 아닌, 화면들이 함께 쓰는 재료를 한곳에 모아 둔 파일입니다.
//   1) 상수           : 공지사항 화면 주소, 작성자 이름, 글자 수 제한, 보기 개수
//   2) 데이터 타입    : 서버에서 받는 공지사항 데이터의 모양
//   3) 서버 통신 함수 : 목록 / 하나 / 이전·다음 / 작성 / 수정 / 삭제
// 날짜 형식은 utils/formatDate.ts, 버튼 모양은 common/buttonStyles.ts (자유게시판과 공용)
// =====================================================================

import api from "./axiosInstance";

// ---------------------------------------------------------------------
// 1) 상수
// ---------------------------------------------------------------------

// 공지사항 목록 화면 주소 (App.tsx 의 라우트와 같은 값)
// 화면 안의 모든 이동은 이 값을 사용 → 주소를 바꿀 때 여기만 고치면 됨
export const NOTICE_PATH = "/dict/notices";

// TB_NOTICE 테이블에는 작성자 칸이 없음 → 화면에는 모두 "게스트"로 표시
export const WRITER_NAME = "게스트";

// 글자 수 제한 (서버 schemas/notice.py 와 같은 값)
export const TITLE_MAX_LENGTH = 200;
export const CONTENT_MAX_LENGTH = 10000;

// 목록 "N개씩 보기" 에서 고를 수 있는 값 (서버는 1~100 까지 받음)
export const PAGE_SIZES = [5, 10, 20];

// ---------------------------------------------------------------------
// 2) 데이터 타입 (서버 응답 모양 = DB TB_NOTICE 컬럼 이름)
// ---------------------------------------------------------------------

// 공지사항 1개
export type Notice = {
  id: number;
  title: string;
  content: string;
  views: number;
  created_dt: string; // 처음 작성한 시간
  updated_dt: string; // 마지막으로 수정한 시간 (처음엔 created_dt 와 같음)
};

// 목록 화면 한 페이지 분량
export type NoticePage = {
  items: Notice[]; // 이번 페이지의 공지사항들
  total: number; // 전체 글 개수
  total_pages: number; // 전체 페이지 수
};

// 이전글 / 다음글 (없으면 null)
export type NoticeLink = { id: number; title: string } | null;

// ---------------------------------------------------------------------
// 3) 서버 통신 함수
//    api 는 팀 공용 axios (서버 주소 http://127.0.0.1:8000 이 미리 들어 있음)
//    → api.get("/notices") 는 http://127.0.0.1:8000/notices 로 요청
// ---------------------------------------------------------------------

// 목록 + 검색  (criteria : "t" = 제목으로 검색, "c" = 내용으로 검색)
export const getNotices = async (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
): Promise<NoticePage> => {
  const response = await api.get("/notices", {
    params: { page, size, criteria, keyword }, // → /notices?page=1&size=10&...
  });
  return response.data;
};

// 공지사항 1개 조회
// countView = true  : 상세 화면에서 글을 읽을 때 → 서버에서 조회수 +1
// countView = false : 수정 화면에서 글을 불러오기만 할 때 → 조회수 그대로
export const getNotice = async (id: string, countView = true): Promise<Notice> => {
  const response = await api.get(`/notices/${id}`, {
    params: { count_view: countView }, // → /notices/3?count_view=false
  });
  return response.data;
};

// 이전글(더 최신 글) / 다음글(더 오래된 글)
export const getAdjacentNotices = async (
  id: string,
): Promise<{ prev: NoticeLink; next: NoticeLink }> => {
  const response = await api.get(`/notices/${id}/adjacent`);
  return response.data;
};

// 작성
export const createNotice = async (title: string, content: string) => {
  const response = await api.post("/notices", { title, content });
  return response.data;
};

// 수정
export const updateNotice = async (id: string, title: string, content: string) => {
  const response = await api.put(`/notices/${id}`, { title, content });
  return response.data;
};

// 삭제
export const deleteNotice = async (id: string) => {
  const response = await api.delete(`/notices/${id}`);
  return response.data;
};
