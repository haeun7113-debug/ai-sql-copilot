import axios from "axios";

// 서버 에러를 화면에 보여줄 문자열 하나로 바꾸기
export const getErrorMessage = (error: unknown): string => {
  // 1) axios 에러가 아니거나 서버 응답이 없음 → 서버 꺼짐, 네트워크 문제
  if (!axios.isAxiosError(error) || !error.response) {
    return "서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.";
  }

  const detail = error.response.data?.detail;

  // 2) HTTPException으로 직접 보낸 에러 → detail이 문자열
  if (typeof detail === "string") {
    return detail;
  }

  // 3) Pydantic 검증 실패(422) → detail이 배열, 첫 번째 msg 사용
  //   => 비밀번호 규칙에 위배 => 에러 메세지는 아래와 같음
  //  {"detail": [{"loc": ["body","password"], "msg": "Value error, 대문자를 1자 이상 포함해야 합니다.", ...}]}
  if (Array.isArray(detail) && detail.length > 0) {
    return detail[0].msg.replace("Value error, ", "");
  }

  // 4) 그 밖의 경우 → 상태 코드에 맞는 기본 문구
  return "요청을 처리하지 못했습니다.";
};
