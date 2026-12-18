// =====================================================================
// 자유게시판 서버 통신 파일
// FastAPI 서버(http://127.0.0.1:8000/dict/free-boards)로 요청
// 화면(tsx)은 이 파일의 함수만 부름 → 서버 주소가 바뀌어도 여기만 고치면 됨
// =====================================================================

import api from "./axiosInstance";
import type {
  FreeBoard,
  FreeBoardPage,
  FreeBoardSave,
  FreeBoardSort,
} from "../types/freeBoard";

// 자유게시판 화면 주소 (App.tsx 의 라우트와 같은 값)
export const FREE_BOARD_PATH = "/dict/free-boards";

// 자유게시판 서버 주소 (server/main.py 의 prefix 와 같은 값)
const FREE_BOARD_API = "/dict/free-boards";

// 목록 + 검색 + 정렬
// criteria : "t" 제목, "c" 내용, "tc" 제목+내용, "w" 작성자
// sort     : "latest" 최신순, "views" 조회순
export const getFreeBoards = async (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
  sort: FreeBoardSort,
): Promise<FreeBoardPage> => {
  const response = await api.get(FREE_BOARD_API, {
    params: { page, size, criteria, keyword, sort }, // → /dict/free-boards?page=1&size=10&...
  });
  return response.data;
};

// 글 1개 조회
// countView = true  : 상세 화면에서 읽을 때 → 조회수 +1
// countView = false : 수정 화면에서 불러오기만 할 때 → 조회수 그대로
export const getFreeBoard = async (id: string, countView = true): Promise<FreeBoard> => {
  const response = await api.get(`${FREE_BOARD_API}/${id}`, {
    params: { count_view: countView },
  });
  return response.data;
};

// 작성 (로그인 없음 → 작성자 이름도 data 에 같이 보냄)
export const createFreeBoard = async (data: FreeBoardSave) => {
  const response = await api.post(FREE_BOARD_API, data);
  return response.data;
};

// 수정
export const updateFreeBoard = async (id: string, data: FreeBoardSave) => {
  const response = await api.put(`${FREE_BOARD_API}/${id}`, data);
  return response.data;
};

// 삭제
export const deleteFreeBoard = async (id: string) => {
  const response = await api.delete(`${FREE_BOARD_API}/${id}`);
  return response.data;
};
