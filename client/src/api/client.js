import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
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
    if (error?.response?.status === 401 && !window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/qr/')) {
      localStorage.removeItem('esds_token');
      localStorage.removeItem('esds_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
