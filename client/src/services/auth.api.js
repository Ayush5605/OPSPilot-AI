import api from "./api";

export const authApi = {
  register: (body) => api.post("/auth/register", body),
  login: (body) => api.post("/auth/login", body),
  me: () => api.get("/auth/me"),
  logout: () => api.post("/auth/logout"),
};
