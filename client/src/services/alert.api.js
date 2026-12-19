import api, { ws, clean } from "./api";

export const alertApi = {
  list: (w, params) => api.get(`${ws(w)}/alerts`, { params: clean(params) }),
  get: (w, id) => api.get(`${ws(w)}/alerts/${id}`),
  update: (w, id, body) => api.patch(`${ws(w)}/alerts/${id}`, body),
  simulate: (w, body) => api.post(`${ws(w)}/alerts/simulate`, body),
};
