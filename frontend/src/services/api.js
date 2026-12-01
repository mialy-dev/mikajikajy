// import axios from "axios";

// const baseURL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");

// const api = axios.create({
//   baseURL,
//   withCredentials: true, // nécessaire pour le cookie HttpOnly « token »
//   headers: { "Content-Type": "application/json" },
// });

// export default api;

import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json"
  }
});

export default api;