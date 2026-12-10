import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const baseURL = import.meta.env.DEV ? "/api/v1" : import.meta.env.VITE_API_URL;
if (!baseURL) {
  throw new Error("VITE_API_URL must be configured before starting the frontend");
}

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export const sessionExpiredEvent = "diur:session-expired";

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };
let refreshRequest: Promise<void> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    const url = config?.url ?? "";
    const isAuthEndpoint = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"].some(
      (path) => url.endsWith(path),
    );
    if (error.response?.status !== 401 || !config || config._retried || isAuthEndpoint) {
      return Promise.reject(error);
    }

    config._retried = true;
    try {
      if (!refreshRequest) {
        refreshRequest = api.post("/auth/refresh").then(
          () => undefined,
          (refreshError: unknown) => {
            if (
              axios.isAxiosError(refreshError) &&
              refreshError.response?.status === 401 &&
              typeof window !== "undefined"
            ) {
              window.dispatchEvent(new Event(sessionExpiredEvent));
            }
            throw refreshError;
          },
        );
      }
      await refreshRequest;
      return api(config);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    } finally {
      refreshRequest = null;
    }
  },
);

/** Implementa la operación local denominada isUnauthorized. */
export const isUnauthorized = (error: unknown): boolean =>
  axios.isAxiosError(error) && error.response?.status === 401;
