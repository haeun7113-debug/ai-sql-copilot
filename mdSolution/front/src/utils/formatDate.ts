// 날짜 형식 (공지사항, 자유게시판이 함께 사용)
//    formatDate("2026-10-21T13:05:00")       → "2026.10.21"
//    formatDate("2026-10-21T13:05:00", true) → "2026.10.21 13:05"
export const formatDate = (value: string, withTime = false) => {
  if (!value) return "";

  const date = new Date(value);
  // 숫자를 두 자리로 : 5 → "05"
  const two = (n: number) => String(n).padStart(2, "0");

  const day = `${date.getFullYear()}.${two(date.getMonth() + 1)}.${two(date.getDate())}`;
  if (!withTime) return day;

  return `${day} ${two(date.getHours())}:${two(date.getMinutes())}`;
};
