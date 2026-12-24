import { useEffect, useState } from "react";
import { getForbiddenWords } from "../apis/forbiddenWordApi";
import type { ForbiddenWordPageResponse } from "../types/forbiddenWord";
import { getErrorMessage } from "../utils/getErrorMessage";

export const initialForbiddenWordsPage: ForbiddenWordPageResponse = {
  items: [],
  total: 0,
  page: 1,
  size: 10,
  total_pages: 0,
  criteria:"",
  keyword:""
};

// 페이지 단위 목록 조회
const useForbiddenWords = (page: number, size: number, criteria: string, keyword: string) => {
  const [data, setData] = useState<ForbiddenWordPageResponse>(initialForbiddenWordsPage);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError("");
        // 서버로 요청
        const serverData = await getForbiddenWords(page, size, criteria, keyword);
        setData(serverData);
      } catch (reason) {
        setError(getErrorMessage(reason));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, size, criteria, keyword]);

  return { data, loading, error };
};

export default useForbiddenWords;
