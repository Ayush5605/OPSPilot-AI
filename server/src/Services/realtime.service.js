let io = null;

export const setIO = (instance) => {
  io = instance;
};

const idOf = (v) => (v == null ? null : String(v._id ?? v));

const emit = (room, event, payload) => {
  try {
    io?.to(room).emit(event, payload);
  } catch (err) {
    console.error(`Socket emit failed (${event}):`, err.message);
  }
};

export const emitToWorkspace = (workspaceId, event, payload) => emit(`workspace:${workspaceId}`, event, payload);
export const emitToUser = (userId, event, payload) => emit(`user:${userId}`, event, payload);

// Called when a member is removed or a workspace is deleted, so live sockets stop receiving its events
export const removeUserFromWorkspaceRoom = (userId, workspaceId) =>
  io?.in(`user:${userId}`).socketsLeave(`workspace:${workspaceId}`);
export const closeWorkspaceRoom = (workspaceId) =>
  io?.in(`workspace:${workspaceId}`).socketsLeave(`workspace:${workspaceId}`);

// ---- Payload builders: small summaries only. Clients refetch via REST for full detail. ----

export const incidentPayload = (i) => ({
  id: idOf(i._id),
  serviceId: idOf(i.serviceId),
  title: i.title,
  severity: i.severity,
  status: i.status,
  isActive: i.isActive,
  assignedTo: idOf(i.assignedTo),
  alertCount: i.alertCount,
  aiStatus: i.aiStatus,
  updatedAt: i.updatedAt,
    alertCount: i.alertCount,
  escalated: Boolean(i.escalatedAt),   // <- add
  aiStatus: i.aiStatus,
});

export const alertPayload = (a, service) => ({
  id: idOf(a._id),
  incidentId: idOf(a.incidentId),
  serviceId: idOf(a.serviceId),
  serviceName: service?.name,
  title: a.title,
  severity: a.severity,
  source: a.source,
  receivedAt: a.receivedAt,
});

export const notificationPayload = (n) => ({
  id: idOf(n._id),
  workspaceId: idOf(n.workspaceId),
  incidentId: idOf(n.incidentId),
  title: n.title,
  message: n.message,
  type: n.type,
  isRead: n.isRead,
  createdAt: n.createdAt,
});