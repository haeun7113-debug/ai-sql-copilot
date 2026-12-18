// 용어 생성 시 타입

export type TermCreate = {
  word_ids: number[];
  term_desc: string;
};

export type TermReturn = {
  id: number;
  term_nm: string;
  term_phy_nm: string;
  data_type: string;
  data_size: number | null;
  term_desc: string;
  created_dt: string;
  updated_dt: string;
};

export type TermListReturn = {
  items: TermReturn[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
  criteria: string;
  keyword: string;
};

export type SearchStatusType = "idle" | "forbidden" | "notFound";

// 용어 검색 기준 : "" = 전체, 서버 term_router.py 의 Literal["", "LOGICAL", "PHYSICAL"] 과 같은 값
export type TermCriteria = "" | "LOGICAL" | "PHYSICAL";
