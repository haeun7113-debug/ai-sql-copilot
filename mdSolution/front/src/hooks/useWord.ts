// 단어 디테일 하나 추가하는 훅
// 단어 상세정보 보여주기

import { useEffect, useState } from "react";
import { getWord } from "../apis/wordApi";
import type { WordResponse } from "../types/word";

export const InitialWordResponse: WordResponse = {
  id: 0,
  logical_nm: "",
  physical_nm: "",
  data_type: "",
  data_size: null,
  domain_yn: "N",
  des: "",
  created_dt: "",
  updated_dt: "",
};

const useWord = (id: number) => {
  const [data, setData] = useState<WordResponse>(InitialWordResponse);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await getWord(id);
        setData(response);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);
  return { data, loading };
};

export default useWord;
