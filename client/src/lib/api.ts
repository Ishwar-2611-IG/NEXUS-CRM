import axios, { type InternalAxiosRequestConfig } from 'axios';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
    sessionGeneration?: number;
  }
}

const baseURL = import.meta.env.VITE_API_URL || '/api/v1';
export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});
let accessToken: string | null = null;
let sessionGeneration = 0;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  sessionGeneration++;
  refreshPromise = null;
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  config.sessionGeneration = sessionGeneration;
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthRoute = String(original?.url ?? '').includes('/auth/');
    if (
      error.response?.status === 401 &&
      original &&
      original.sessionGeneration === sessionGeneration &&
      accessToken &&
      !original._retry &&
      !isAuthRoute
    ) {
      original._retry = true;
      const generation = sessionGeneration;
      refreshPromise ??= api
        .post('/auth/refresh', {}, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
        .then((response) => {
          const token = response.data.data.accessToken as string;
          if (generation !== sessionGeneration) return null;
          accessToken = token;
          return token;
        })
        .catch((refreshError) => {
          if (generation === sessionGeneration && refreshError.response?.status === 401) {
            setAccessToken(null);
            window.dispatchEvent(new Event('nexus-session-ended'));
          }
          return null;
        })
        .finally(() => {
          if (generation === sessionGeneration) refreshPromise = null;
        });
      const token = await refreshPromise;
      if (token && generation === sessionGeneration) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  },
);
