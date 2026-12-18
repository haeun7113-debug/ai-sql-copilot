import axios from "axios";
import type { ForbiddenWordUpSert } from "../types/forbiddenWord";
import api from "./axiosInstance";

// fastapi router랑 통신

const url = "http://127.0.0.1:8000/dict/forbiddenWord";

export const getForbiddenWords = async (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
) => {
  const response = await axios.get(`${url}`, {
    params: { page, size, criteria, keyword },
  });
  return response.data;
};

export const getForbiddenWord = async (id: string) => {
  const response = await api.get(`${url}/${id}`);
  return response.data;
};

// 삽입
export const putForbiddenWord = async (forbiddenWord: ForbiddenWordUpSert) => {
  const response = await api.post(`${url}`, forbiddenWord);
  return response.data;
};

// 수정
export const updateForbiddenWord = async (id: string, forbiddenWord: ForbiddenWordUpSert) => {
  console.log("수정할 금지어", forbiddenWord);
  const response = await api.put(`${url}/${id}`, forbiddenWord);
  return response.data;
};

// // 삭제
// export const deleteForbiddenWord = async (id: string) => {
//   const response = await api.delete(`${url}/${id}`);
//   return response.data;
// };



