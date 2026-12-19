import axios from 'axios';
export const baseURL = import.meta.env.VITE_API_BASE_URL;
export default axios.create({ baseURL, timeout: 10000, withCredentials: true });
