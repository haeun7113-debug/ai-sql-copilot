// 단어 생성시 타입
export type WordCreate = {
  logical_nm: string;
  physical_nm: string;
  data_type: string;
  data_size: number | null;
  domain_yn: "Y" | "N";
  des: string ;
};

// 단어 수정시 타입 (무조건 domain_yn 선택하게끔)
export type WordUpdate = {
  logical_nm: string ;
  physical_nm: string ;
  data_type: string ;
  data_size: number | null;
  domain_yn: "Y" | "N";
  des: string
};

// 서버에서 단어 받아서 프론트에서 쓸 타입
export type WordResponse = {
  can_edit?: boolean;
  id: number;
  logical_nm: string;
  physical_nm: string;
  data_type: string;
  data_size: number | null;
  domain_yn: "Y" | "N";
  des: string;
  created_dt: string;
  updated_dt: string;
};

// 서버에서 단어 리스트 받아서 프론트에서 쓸 타입
export type WordListResponse = {
  items: WordResponse[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
  criteria: string;
  keyword: string;
  data_type: string | null;
  domain_yn: "Y" | "N" | null;
};
