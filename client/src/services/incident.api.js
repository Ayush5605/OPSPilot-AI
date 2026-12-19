import api, { ws, clean } from "./api";

export const incidentApi = {
  list: (w, params) => api.get(`${ws(w)}/incidents`, { params: clean(params) }),
  get: (w, id) => api.get(`${ws(w)}/incidents/${id}`),
  update: (w, id, body) => api.patch(`${ws(w)}/incidents/${id}`, body),
  acknowledge: (w, id, note) => api.post(`${ws(w)}/incidents/${id}/acknowledge`, { note }),
  assign: (w, id, userId) => api.post(`${ws(w)}/incidents/${id}/assign`, { userId }),
  analyze: (w, id) => api.post(`${ws(w)}/incidents/${id}/analyze`),
  resolve: (w, id, note) => api.post(`${ws(w)}/incidents/${id}/resolve`, { note }),
  close: (w, id, note) => api.post(`${ws(w)}/incidents/${id}/close`, { note }),
  events: (w, id) => api.get(`${ws(w)}/incidents/${id}/events`),
  createTask: (w, id, body) => api.post(`${ws(w)}/incidents/${id}/tasks`, body),
};
