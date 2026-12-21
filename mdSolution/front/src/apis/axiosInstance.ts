import axios from "axios";

export const ACCESS_TOKEN_KEY = "access_token";
const api = axios.create({ baseURL: "http://127.0.0.1:8000" });

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);
    const profileUpdate = (error.config?.url === "/auth/me" && error.config?.method === "put") ||
      error.config?.url === "/auth/me/verify-password";
    if (
      error.response?.status === 401 && token &&
      (profileUpdate || !error.config?.url?.startsWith("/auth/")) &&
      error.config?.headers?.Authorization === `Bearer ${token}`
    ) {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
      window.location.replace("/login?expired=1");
    }
    return Promise.reject(error);
  },
);

export default api;
