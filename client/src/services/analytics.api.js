import api, { ws, clean } from "./api";

export const analyticsApi = {
  overview: (w, params) => api.get(`${ws(w)}/analytics/overview`, { params: clean(params) }),
  incidents: (w, params) => api.get(`${ws(w)}/analytics/incidents`, { params: clean(params) }),
  services: (w, params) => api.get(`${ws(w)}/analytics/services`, { params: clean(params) }),
  mttr: (w, params) => api.get(`${ws(w)}/analytics/mttr`, { params: clean(params) }),
};
