import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL || import.meta.env.VITE_API_BASE_URL,
  timeout: parseInt(import.meta.env.VITE_API_TIMEOUT) || 60000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default axiosClient;