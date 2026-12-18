import axios from "axios";
import type { TermCreate, TermCriteria, TermListReturn, TermReturn } from "../types/term";

const url = "http://localhost:8000/dict/terms";

export const getTerms = async (
  page: number,
  size: number,
  criteria: TermCriteria,
  keyword: string,
) => {
  const response = await axios.get<TermListReturn>(`${url}`, {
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
  const response = await axios.post<TermReturn>(`${url}`, data);
  return response.data;
};
