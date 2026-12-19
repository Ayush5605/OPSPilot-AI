import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
export const SOCKET_URL = new URL(API_URL, window.location.origin).origin;

const api = axios.create({ baseURL: API_URL, withCredentials: true, timeout: 30000 });

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

// Unwrap { success, message, data } -> data, and normalise errors
api.interceptors.response.use(
  (res) => res.data?.data ?? {},
  (err) => {
    const status = err.response?.status;
    const body = err.response?.data;
    let message = body?.message;
    if (!message) {
      if (err.code === "ECONNABORTED") message = "The request timed out";
      else if (err.message === "Network Error") message = "Cannot reach the server";
      else message = "Something went wrong";
    }
    const error = new Error(message);
    error.status = status;
    error.errors = body?.errors || [];
    const url = err.config?.url || "";
    if (status === 401 && !url.startsWith("/auth/")) onUnauthorized?.();
    return Promise.reject(error);
  }
);

// Drop empty filters so they are not sent as ?status=
export const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));

export const ws = (id) => `/workspaces/${id}`;

export default api;
