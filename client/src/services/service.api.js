import api, { ws, clean } from "./api";

export const serviceApi = {
  list: (w, params) => api.get(`${ws(w)}/services`, { params: clean(params) }),
  create: (w, body) => api.post(`${ws(w)}/services`, body),
  update: (w, id, body) => api.patch(`${ws(w)}/services/${id}`, body),
  remove: (w, id) => api.delete(`${ws(w)}/services/${id}`),
};
