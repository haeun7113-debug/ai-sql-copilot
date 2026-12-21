// common_code 서버와 연결하는 api

import api from "./axiosInstance";

const url = "/dict/commonCode";

export const getCommonCode = async () => {
  const response = await api.get(`${url}`);
  return response.data;
};
