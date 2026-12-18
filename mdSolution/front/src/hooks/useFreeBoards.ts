import { useEffect, useState } from "react";
import { getFreeBoards } from "../apis/freeBoardApi";
import { getErrorMessage } from "../utils/getErrorMessage";
import type { FreeBoardPage, FreeBoardSort } from "../types/freeBoard";

const initialPage: FreeBoardPage = {
  items: [],
  total: 0,
  page: 1,
  size: 10,
  total_pages: 0,
};

// 자유게시판 목록 조회 훅
// page, size, criteria, keyword, sort 중 하나라도 바뀌면 서버에 다시 요청
const useFreeBoards = (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
  sort: FreeBoardSort,
) => {
  const [data, setData] = useState<FreeBoardPage>(initialPage);
  const [loading, setLoading] = useState<boolean>(true);
  // 서버 꺼짐·오류 → 화면에 "게시글이 없습니다" 대신 오류 문구를 보여주려고 따로 저장
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(""); // 다시 요청할 때는 이전 오류 지우기
        const serverData = await getFreeBoards(page, size, criteria, keyword, sort);
        setData(serverData);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, size, criteria, keyword, sort]);

  return { data, loading, error };
};

export default useFreeBoards;
