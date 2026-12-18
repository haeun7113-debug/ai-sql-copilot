// TermList.tsx에서 사용될 훅 만들기
// 이 훅의 역할 : getTerms를 page, size, criteria, keyword 값의 변동되서 검색될때마다 실행되서 Term의 결과를 받아옴

import { useEffect, useState } from "react";
import { getTerms } from "../apis/termApi";
import type { TermCriteria, TermListReturn } from "../types/term";

export const initialTermListReturn = {
  items: [],
  total: 0,
  page: 1,
  size: 10,
  total_pages: 0,
  criteria: "",
  keyword: "",
};

const useTerms = (page: number, size: number, criteria: TermCriteria, keyword: string) => {
  const [termData, setTermData] = useState<TermListReturn>(initialTermListReturn);
  const [loading, SetLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        SetLoading(true);
        const termResponse = await getTerms(page, size, criteria, keyword);
        setTermData(termResponse);
      } catch (error) {
        console.log(error);
      } finally {
        SetLoading(false);
      }
    };
    fetchData();
  }, [page, size, criteria, keyword]);

  return { termData, loading };
};

export default useTerms;
