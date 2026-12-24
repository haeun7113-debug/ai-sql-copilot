// common_code 목록들 받아서 wordlist.tsx에 뿌리는 훅
// 그냥 서버에서 데이터값들 받아서 페이지 최초 접속때만 리렌더링 되게 => 의존성은 []

import { useEffect, useState } from "react";
import { getCommonCode } from "../apis/commonCodeApi";
import type { CommonCodeType } from "../types/commonCode";

export const initialCommonCode:CommonCodeType = {
  dType: [],
  nmType: [],
};

const useCommonCode = () => {
  const [commonCodeData, setCommonCodeData] = useState<CommonCodeType>(initialCommonCode);
  const [commonCodeLoading, setCommonCodeLoading] = useState<boolean>(true);
  const [commonCodeError, setCommonCodeError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setCommonCodeLoading(true);
        const serverData = await getCommonCode();
        setCommonCodeData(serverData);
        setCommonCodeError(false);
      } catch (error) {
        console.error(error);
        setCommonCodeError(true);
      } finally {
        setCommonCodeLoading(false);
      }
    };
    fetchData();
  }, []);
  return { commonCodeData, commonCodeLoading, commonCodeError };
};

export default useCommonCode;
