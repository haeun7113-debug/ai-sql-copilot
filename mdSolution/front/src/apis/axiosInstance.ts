import axios from "axios";

// 헤더에 localStorage에 저장된 access_token 꺼내서 모든 요청에 붙여서 보내기

const api = axios.create({ baseURL: "http://127.0.0.1:8000" });

// 요쳥 보내기 전에 매번 실행
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 제한시간 안에 유지
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.url !== "/auth/me") {
      localStorage.removeItem("access_token");
      window.location.href = "/users/signin"; // 로그인 페이지로
    }
    return Promise.reject(error);
  },
);

export default api;
