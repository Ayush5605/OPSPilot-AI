import api, { ws, clean } from "./api";

export const taskApi = {
  list: (w, params) => api.get(`${ws(w)}/tasks`, { params: clean(params) }),
  create: (w, body) => api.post(`${ws(w)}/tasks`, body),
  update: (w, id, body) => api.patch(`${ws(w)}/tasks/${id}`, body),
  remove: (w, id) => api.delete(`${ws(w)}/tasks/${id}`),
};
