import axios from "axios";
import type {
  WordCreate,
  WordListResponse,
  WordResponse,
  WordUpdate,
} from "../types/word";

const url = "http://localhost:8000/dict/words";

// TB_WORD 리스트 받아오기(페이지, 사이즈 맞춰서)
export const getWords = async (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
  data_type: string,
  domain_yn: "Y" | "N" | "", // "" => 전체 선택
) => {
  const response = await axios.get<WordListResponse>(`${url}`, {
    params: {
      page,
      size,
      criteria,
      keyword,
      data_type,
      domain_yn: domain_yn || undefined, // 전체 선택 경우 => "" => 거짓 => undefined
    },
  });
  return response.data;
};

// TB_WORD의 단어 상세정보 받아오기
export const getWord = async (id: number) => {
  const response = await axios.get<WordResponse>(`${url}/${id}`);
  return response.data;
};

// 새로운 단어 생성
export const putWord = async (data: WordCreate) => {
  const response = await axios.post(`${url}`, data);
  return response.data;
};

// 단어 수정
export const updateWord = async (id: number, data: WordUpdate) => {
  const response = await axios.put<number>(`${url}/${id}`, data);
  return response.data;
};

// 단어 삭제
export const deleteWord = async (id: number) => {
  const response = await axios.delete(`${url}/${id}`);
  return response.data;
};

// 물리명 유효성 검사 api 추가해야함
export const getAvailability = async (data: string) => {
  const response = await axios.get(`${url}/check`, { params: { physical_nm: data } });
  return response.data;
};

// 쿼리 스트링 : GET 주로사용, DELETE 사용은 가능
// 요청본문(Request Body) : POST, PUT 주로 사용
