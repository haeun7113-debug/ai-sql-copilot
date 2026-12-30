import api from "./axiosInstance";
import type { SchemaTable } from "../types/schema.ts"

// fastapi router랑 통신
const url = "/schemaInfo";

export interface SchemaSearchParams {
  page: number;
  size: number;
  keyword: string;
  criteria: string;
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

export interface SchemaCountResponse {
  all_count: number;
  a_count: number;
  b_count: number;
  c_count: number;
}

// Oracle 응답의 대문자 키와 일반적인 소문자 키 모두 처리
const getValue = (row: any, key: string) =>
    row?.[key.toLowerCase()] ?? row?.[key.toUpperCase()] ?? null;

export const getSchemaList = async (
    params: SchemaSearchParams
) => {
  const response = await api.get(`${url}/list`, { params });
  const result = response.data;

  return {
    ...result,
    items: (result.items ?? []).map((row: any) => ({
      table_nm: getValue(row, "table_nm"),
      column_nm: getValue(row, "column_nm"),
      column_comment: getValue(row, "column_comment"),
      data_type: getValue(row, "data_type"),
      data_size: getValue(row, "data_size"),
      term_nm: getValue(row, "term_nm"),
      term_phy_nm: getValue(row, "term_phy_nm"),
      term_type: getValue(row, "term_type"),
      term_size: getValue(row, "term_size"),
      match_status: getValue(row, "match_status"),
      comparison_reasons: getValue(row, "comparison_reasons") ?? [],
      recommended_terms: getValue(row, "recommended_terms") ?? [],
      column_seq: getValue(row, "column_seq"),
    })),
  };
};

export const getSchemaCollect =
    async (): Promise<SchemaCollectResponse> => {
      const response = await api.post(`${url}/collect`);
      return response.data;
    };

export const getSchemaCount = async (): Promise<SchemaCountResponse> => {
  const response = await api.get(`${url}/count`);
  const row = response.data;

  return {
    all_count: Number(getValue(row, "all_count") ?? 0),
    a_count: Number(getValue(row, "a_count") ?? 0),
    b_count: Number(getValue(row, "b_count") ?? 0),
    c_count: Number(getValue(row, "c_count") ?? 0),
  };
};

export const getErdSchema = async (): Promise<SchemaTable[]> => {
  const response = await api.get<SchemaTable[]>(
      `${url}/erd`
  );

  return response.data;
};



