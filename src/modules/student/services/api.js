import axios from "axios";

// Set VITE_USE_MOCK=false in .env to use a real backend.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.PROD ? "/api" : "http://localhost:8000/api"),
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Attach a login token when one exists (placeholder for future authentication)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("stl_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message || error.message || "Something went wrong";
    return Promise.reject(new Error(message));
  },
);

// Returns a copy of mock data after a short delay, like a real network call.
export function mockResolve(data, delay = 250) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(data)), delay);
  });
}

// GET helper: mock data in demo mode, real request otherwise.
export async function getData(url, mockData, config) {
  if (USE_MOCK) return mockResolve(mockData);
  const response = await api.get(url, config);
  return response.data;
}

// POST / PUT / DELETE helper.
export async function sendData(method, url, payload, mockResult) {
  if (USE_MOCK) return mockResolve(mockResult ?? payload);
  const response = await api.request({ method, url, data: payload });
  return response.data;
}

export default api;
