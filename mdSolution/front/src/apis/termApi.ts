import api from "./axiosInstance";
import type { TermCreate, TermCriteria, TermListReturn, TermReturn } from "../types/term";

const url = "/dict/terms";

export const getTerms = async (
  page: number,
  size: number,
  criteria: TermCriteria,
  keyword: string,
) => {
  const response = await api.get<TermListReturn>(`${url}`, {
    params: {
      page,
      size,
      criteria,
      keyword,
    },
  });
  return response.data;
};

export const postTerm = async (data: TermCreate) => {
  const response = await api.post<TermReturn>(`${url}`, data);
  return response.data;
};
