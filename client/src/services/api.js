import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  timeout: 15000,
  headers: { 'X-Natours-Request': '1' },
});

export function requestMessage(error, fallback) {
  if (!error.response) return 'The server could not be reached. Please try again.';
  if (error.response.status === 401 && !['/users/login', '/users/updateMyPassword'].includes(error.config?.url)) return 'Your session has expired. Please log in again.';
  return error.response.data?.message || fallback;
}

export default api;
