// 단어 리스트를 서버에서 받아와서 실행해주는 훅

import { useEffect, useState } from "react";
import { getWords } from "../apis/wordApi";
import type { WordListResponse } from "../types/word";

// 서버에서 받아올 데이터의 해당 파일에서의 초기 상태 정의
export const initialWordListResponse: WordListResponse = {
  items: [],
  total: 0,
  page: 1,
  size: 10,
  total_pages: 0,
  criteria: "",
  keyword: "",
  data_type: "",
  domain_yn: null,
};

const useWords = (
  page: number,
  size: number,
  criteria: string,
  keyword: string,
  data_type: string,
  domain_yn: "Y" | "N" | "",
) => {
  const [data, setData] = useState<WordListResponse>(initialWordListResponse);
  // 서버에서 데이터를 받는 과정이면 loading = true, 아니면 false
  // 초기 상태는 true로 한다. 이 훅이 실행된다는건 서버로부터 데이터를 가져온다 => loading중이라는 뜻
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await getWords(
          page,
          size,
          criteria,
          keyword,
          data_type,
          domain_yn,
        );
        setData(response); // 객체로 변환되었기 때문에 바로 집어넣기
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, size, criteria, keyword, data_type, domain_yn]);

  return { data, loading };
};

export default useWords;
