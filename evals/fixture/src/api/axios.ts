import axios from 'axios';

export interface ApiResponse<T> {
	element: T | null;
}

export const axiosInstance = axios.create({ baseURL: import.meta.env.VITE_API_URL });
