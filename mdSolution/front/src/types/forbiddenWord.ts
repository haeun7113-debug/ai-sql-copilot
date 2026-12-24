
// 등록 및 수정 공통 타입
export type ForbiddenWordUpSert = {
  id?: number;
  logical_nm: string;
  physical_nm: string;
  des: string;
};

// 조회 - 서버 조회 후 응답해 오는 데이터
export type ForbiddenWordResponse = {
  can_edit?: boolean;
  id: number;
  logical_nm: string;
  physical_nm: string;
  des:string;
  create_dt: string;
  update_dt: string;
};

// 페이지 조회 - 서버 조회 후 응답해 오는 데이터
export type ForbiddenWordPageResponse = {
  items: ForbiddenWordResponse[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
  criteria: string;
  keyword: string;
};

// 프론트에서 쓸 타입
export type ForbiddenWord = {
  id: number;
  logical_nm: string;
  physical_nm: string;
  data_type: string;
  data_size: number;
  domain_yn: string;
  des:string;
  create_dt: string;
  update_dt: string;
};

