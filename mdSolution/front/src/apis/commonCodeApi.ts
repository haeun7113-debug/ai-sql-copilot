// common_code 서버와 연결하는 api

import axios from "axios";

const url = "http://localhost:8000/dict/commonCode";

export const getCommonCode = async () => {
  const response = await axios.get(`${url}`);
  return response.data;
};
