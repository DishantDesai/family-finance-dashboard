import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (err: unknown) => {
    if (axios.isAxiosError(err)) {
      const message =
        (err.response?.data as { error?: string })?.error ?? err.message ?? "Request failed";
      return Promise.reject(new Error(message));
    }
    return Promise.reject(err);
  }
);
