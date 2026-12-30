export interface SchemaComparisonReason {
  code: string;
  message: string;
}

export interface SchemaTermRecommendation {
  id: number;
  term_nm: string;
  term_phy_nm: string;
  data_type: string;
  data_size: number | null;
  reason_code: string;
  reason: string;
}

export interface SchemaCompareItem {
  table_nm: string | null;
  column_nm: string | null;
  column_comment: string | null;
  data_type: string | null;
  data_size: number | string | null;
  term_nm: string | null;
  term_phy_nm: string | null;
  term_type: string | null;
  term_size: number | string | null;
  match_status: "A" | "B" | "C";
  comparison_reasons: SchemaComparisonReason[];
  recommended_terms: SchemaTermRecommendation[];
  column_seq: number | string | null;
}

export interface SchemaCompareListResponse {
  items: SchemaCompareItem[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
  criteria: string;
  keyword: string;
}

export interface SchemaCountResponse {
  all_count: number;
  a_count: number;
  b_count: number;
  c_count: number;
}

export interface SchemaCollectResponse {
  message: string;
  started_dt: string;
  inserted_count: number;
  updated_count: number;
  skipped_count: number;
  table_count: number;
  column_count: number;
}

export type SchemaColumn = {
  column_seq: number;
  column_nm: string;
  column_comment: string | null;
  data_type: string;
  data_length: number | null;
  null_yn: string | null;
  pk_yn: string | null;
};

export type SchemaTable = {
  table_nm: string;
  table_comment: string | null;
  columns: SchemaColumn[];
};
