import api, { ws, clean } from "./api";

export const notificationApi = {
  list: (w, params) => api.get(`${ws(w)}/notifications`, { params: clean(params) }),
  read: (w, id) => api.patch(`${ws(w)}/notifications/${id}/read`),
  readAll: (w) => api.patch(`${ws(w)}/notifications/read-all`),
};
