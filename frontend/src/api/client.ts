import axios, { AxiosError } from 'axios';

const TOKEN_KEY = 'khata_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    // An expired/invalid token on a protected route logs the user out
    if (error.response?.status === 401 && !url.startsWith('/auth/login')) {
      clearToken();
      window.dispatchEvent(new Event('khata:unauthorized'));
    }
    return Promise.reject(error);
  }
);

interface ApiErrorBody {
  error?: string;
  details?: { field: string; message: string }[];
}

/** Turn any thrown error into a readable message for the UI. */
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) return 'Cannot reach the server. Check your internet connection.';
    const body = err.response.data;
    if (body?.details?.length) return body.details.map((d) => d.message).join('. ');
    if (body?.error) return body.error;
  }
  return 'Something went wrong. Please try again.';
}
