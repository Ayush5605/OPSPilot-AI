import { Incident } from "../Models/Incident.model.js";
import { Alert } from "../Models/Alert.model.js";
import { IncidentEvent } from "../Models/IncidentEvent.model.js";
import { Membership } from "../Models/Membership.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { INCIDENT_TRANSITIONS, ROLE_RANK } from "../utils/constants.js";
import { logEvent } from "./incidentEvent.service.js";
import { syncServiceStatus } from "./serviceHealth.service.js";
import { createNotifications } from "./notification.service.js";
import { emitToWorkspace, incidentPayload } from "./realtime.service.js";

const populateRefs = [
  { path: "serviceId", select: "name environment status" },
  { path: "assignedTo", select: "name email avatar" },
];

const findOrThrow = async (workspaceId, incidentId) => {
  const incident = await Incident.findOne({ _id: incidentId, workspaceId });
  if (!incident) throw new ApiError(404, "Incident not found");
  return incident;
};

export const listIncidents = async (workspaceId, q) => {
  const { page, limit, status, severity, serviceId, assignedTo, search, active } = q;
  const filter = { workspaceId };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (serviceId) filter.serviceId = serviceId;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (active) filter.isActive = active === "true";
  if (search) filter.title = { $regex: escapeRegex(search), $options: "i" };

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .select("-alertIds")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(populateRefs)
      .lean(),
    Incident.countDocuments(filter),
  ]);
  return { incidents, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const getIncident = async (workspaceId, incidentId) => {
  const incident = await Incident.findOne({ _id: incidentId, workspaceId })
    .select("-alertIds")
    .populate(populateRefs)
    .lean();
  if (!incident) throw new ApiError(404, "Incident not found");

  const alerts = await Alert.find({ workspaceId, incidentId })
    .select("-payload")
    .sort({ receivedAt: -1 })
    .limit(50)
    .lean();
  return { ...incident, alerts };
};

const EVENT_FOR_STATUS = {
  ACKNOWLEDGED: "INCIDENT_ACKNOWLEDGED",
  RESOLVED: "INCIDENT_RESOLVED",
  CLOSED: "INCIDENT_CLOSED",
};

const assertTransition = (from, to) => {
  if (from === to) throw new ApiError(409, `Incident is already ${to}`);
  if (!INCIDENT_TRANSITIONS[from].includes(to)) {
    throw new ApiError(409, `Cannot move incident from ${from} to ${to}`);
  }
};

export const transitionIncident = async (workspaceId, incidentId, toStatus, actorId, { note } = {}) => {
  const incident = await findOrThrow(workspaceId, incidentId);
  const from = incident.status;
  assertTransition(from, toStatus);

  const now = new Date();
  const set = { status: toStatus };
  const unset = {};
  if (toStatus !== "CLOSED" && !incident.acknowledgedAt) set.acknowledgedAt = now;
  if (toStatus === "RESOLVED") { set.resolvedAt = now; set.isActive = false; }
  if (toStatus === "CLOSED") set.isActive = false;
  if (from === "RESOLVED" && toStatus === "INVESTIGATING") { set.isActive = true; unset.resolvedAt = ""; }

  const update = { $set: set };
  if (Object.keys(unset).length) update.$unset = unset;

  let updated;
  try {
    // status in the filter = optimistic concurrency guard against double-clicks / races
    updated = await Incident.findOneAndUpdate({ _id: incidentId, workspaceId, status: from }, update, { new: true });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, "A newer active incident already exists for this alert signature; cannot reopen");
    }
    throw err;
  }
  if (!updated) throw new ApiError(409, "Incident was changed by someone else, refresh and retry");

  await logEvent({
    workspaceId,
    incidentId,
    actorId,
    eventType: EVENT_FOR_STATUS[toStatus] || "STATUS_CHANGED",
    description: `Status changed from ${from} to ${toStatus}${note ? `: ${note}` : ""}`,
    metadata: { from, to: toStatus },
  });
  await syncServiceStatus(workspaceId, updated.serviceId);
  const payload = incidentPayload(updated);
emitToWorkspace(workspaceId, "incident:updated", payload);
if (toStatus === "RESOLVED") emitToWorkspace(workspaceId, "incident:resolved", payload);
  return updated;
};

export const updateIncident = async (workspaceId, incidentId, actorId, { status, ...fields }) => {
  const incident = await findOrThrow(workspaceId, incidentId);
  if (incident.status === "CLOSED") throw new ApiError(409, "Closed incidents cannot be edited");
  if (status && status !== incident.status) assertTransition(incident.status, status); // fail before any change

  const previous = {};
  const changes = {};
  for (const k of ["title", "description", "severity"]) {
    if (fields[k] !== undefined && fields[k] !== incident[k]) {
      previous[k] = incident[k];
      changes[k] = fields[k];
    }
  }

  if (Object.keys(changes).length) {
    Object.assign(incident, changes);
    await incident.save();
    await logEvent({
      workspaceId,
      incidentId,
      actorId,
      eventType: changes.severity ? "SEVERITY_CHANGED" : "INCIDENT_UPDATED",
      description: `Updated: ${Object.keys(changes).join(", ")}`,
      metadata: { previous, changes },
    });
    if (changes.severity) await syncServiceStatus(workspaceId, incident.serviceId);
  }

  if (status && status !== incident.status) {
    return transitionIncident(workspaceId, incidentId, status, actorId);
  }
  return incident;
};

export const assignIncident = async (workspaceId, incidentId, actorId, userId) => {
  const incident = await findOrThrow(workspaceId, incidentId);
  if (!incident.isActive) throw new ApiError(409, "Cannot assign a resolved or closed incident");

  if (userId) {
    const m = await Membership.findOne({ workspaceId, userId });
    if (!m) throw new ApiError(400, "User is not a member of this workspace");
    if (ROLE_RANK[m.role] < ROLE_RANK.ENGINEER) throw new ApiError(400, "Viewers cannot be assigned incidents");
  }

  const previous = incident.assignedTo;
  incident.assignedTo = userId || null;
  await incident.save();

  await logEvent({
    workspaceId,
    incidentId,
    actorId,
    eventType: "INCIDENT_ASSIGNED",
    description: userId ? "Incident assigned" : "Incident unassigned",
    metadata: { assignedTo: userId || null, previous },
  });

  // Step 7: notify the new assignee (not when assigning yourself)
  if (userId && String(userId) !== String(actorId)) {
    await createNotifications(workspaceId, [userId], {
      incidentId,
      title: "Incident assigned to you",
      message: incident.title,
      type: "INCIDENT_ASSIGNED",
    });
  }

  const populated = await Incident.findById(incidentId).populate(populateRefs);
  emitToWorkspace(workspaceId, "incident:assigned", incidentPayload(populated));
  emitToWorkspace(workspaceId, "incident:updated", incidentPayload(populated));
  return populated;
};

export const listEvents = async (workspaceId, incidentId) => {
  await findOrThrow(workspaceId, incidentId);
  return IncidentEvent.find({ workspaceId, incidentId })
    .sort({ createdAt: 1 })
    .populate("actorId", "name email avatar")
    .lean();
};