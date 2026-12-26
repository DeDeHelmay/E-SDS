import axios from 'axios';
import { mockAdapter } from './mockApi.js';

export const IS_MOCK_MODE = import.meta.env.VITE_MOCK_MODE === 'true';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  ...(IS_MOCK_MODE ? { adapter: mockAdapter } : {}),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('esds_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const onLoginOrQr = IS_MOCK_MODE
      ? window.location.hash.startsWith('#/login') || window.location.hash.startsWith('#/qr/')
      : window.location.pathname.startsWith('/login') || window.location.pathname.startsWith('/qr/');

    if (error?.response?.status === 401 && !onLoginOrQr) {
      localStorage.removeItem('esds_token');
      localStorage.removeItem('esds_user');
      if (IS_MOCK_MODE) {
        window.location.hash = '#/login';
      } else {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
