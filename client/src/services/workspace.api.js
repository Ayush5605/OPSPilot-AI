import api, { ws } from "./api";

export const workspaceApi = {
  list: () => api.get("/workspaces"),
  create: (body) => api.post("/workspaces", body),
  get: (id) => api.get(ws(id)),
  update: (id, body) => api.patch(ws(id), body),
  remove: (id) => api.delete(ws(id)),
  members: (id) => api.get(`${ws(id)}/members`),
  addMember: (id, body) => api.post(`${ws(id)}/members`, body),
  updateMember: (id, userId, body) => api.patch(`${ws(id)}/members/${userId}`, body),
  removeMember: (id, userId) => api.delete(`${ws(id)}/members/${userId}`),
};

export const integrationApi = {
  list: (id) => api.get(`${ws(id)}/integration-keys`),
  create: (id, body) => api.post(`${ws(id)}/integration-keys`, body),
  revoke: (id, keyId) => api.delete(`${ws(id)}/integration-keys/${keyId}`),
};
