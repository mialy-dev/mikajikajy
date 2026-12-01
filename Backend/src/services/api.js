
import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://backend-alpha-dun-90.vercel.app";

const api = axios.create({
  baseURL: `${API_URL.replace(/\/+$/, "")}/api`,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;
