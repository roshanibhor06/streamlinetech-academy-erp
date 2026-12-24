import axios from "axios";

// Toggle VITE_USE_MOCK=false when connecting to the Spring Boot + SQL Server backend.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_INDUSTRY_API_BASE_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.PROD ? "/api/industry" : "http://localhost:8080/api/industry"),
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("sb_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.message || err.message || "Request failed";
    return Promise.reject(new Error(message));
  },
);

export function mockResolve(data, delay = 120) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(data)), delay);
  });
}

export async function getIndustryData(url, mockData, config) {
  if (USE_MOCK) return mockResolve(mockData);
  const response = await api.get(url, config);
  return response.data;
}

export async function sendIndustryData(method, url, payload, mockResult) {
  if (USE_MOCK) return mockResolve(mockResult ?? payload);
  const response = await api.request({ method, url, data: payload });
  return response.data;
}

export default api;
