// 자유게시판 데이터 타입
// 서버에서 받는 데이터 모양 = DB TB_FREE_BOARD 컬럼 이름 (서버 schemas/free_board.py 와 같음)

// 게시글 1개
export type FreeBoard = {
  id: number;
  title: string;
  content: string;
  writer: string;
  views: number;
  created_dt: string; // 처음 작성한 시간
  updated_dt: string; // 마지막으로 수정한 시간
  can_edit: boolean;
};

// 목록 정렬 방식 : latest = 최신순(새 글이 위), views = 조회순(조회수 많은 글이 위)
export type FreeBoardSort = "latest" | "views";

// 목록 화면 한 페이지 분량
export type FreeBoardPage = {
  items: FreeBoard[]; // 이번 페이지의 게시글들
  total: number; // 전체 글 개수
  page: number;
  size: number;
  total_pages: number; // 전체 페이지 수
};

// 작성 / 수정할 때 서버로 보내는 값
export type FreeBoardSave = {
  title: string;
  content: string;
};
