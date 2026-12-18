import { useEffect, useState } from "react";
import { getForbiddenWord } from "../apis/forbiddenWordApi";
import type { ForbiddenWordResponse } from "../types/forbiddenWord";

export const initialForbiddenWord: ForbiddenWordResponse = {
  id: 0,
  logical_nm: "",
  physical_nm: "",
  des:"",
  create_dt: "",
  update_dt: ""
};

// Custom Hook
// 한개의 게시글과 댓글을 조회하는 훅
const useForbiddenWord = (id: string | undefined) => {
  const [forbiddenWord, setForbiddenWord] = useState<ForbiddenWordResponse>(initialForbiddenWord);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchData = async () => {
    try {
      // id 없는 경우 처리
      if (!id) return;

      // 서버로 요청
      const serverData = await getForbiddenWord(id);

      setForbiddenWord(serverData);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  return { forbiddenWord, loading, refresh:fetchData };
  // 키 이름(refresh) ≠ 변수 이름(fetchData) → 둘 다 적어야 함
};

export default useForbiddenWord;
