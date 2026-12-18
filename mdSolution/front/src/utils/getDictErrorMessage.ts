import axios from "axios";

// 단어/용어 관련된 에러 메세지 가져오기
export const getDictErrorMessage = (error: unknown): string => {
  if (!axios.isAxiosError(error) || !error.response) {
    return "서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.";
  }
  // HTTPException에서 보낸 에러, detail이 문자열
  const detail = error.response.data?.detail;
  if (typeof detail === "string") {
    return detail;
  }
  // Pydantic 검증 실패(422)에서 보낸 에러, detail이 배열 (msg가 영어라 한국어 공통 문구로 대신)
  if (Array.isArray(detail)) {
    return "입력값을 다시 확인해주세요.";
  }
  return "요청을 처리하지 못했습니다.";
};
