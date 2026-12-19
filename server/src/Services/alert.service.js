import mongoose from "mongoose";
import { Alert } from "../Models/Alert.model.js";
import { Incident } from "../Models/Incident.model.js";
import { Service } from "../Models/Service.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { buildFingerprint, normalizeText } from "../utils/fingerprint.js";
import { SCENARIOS } from "../utils/simulationScenarios.js";
import { logEvent } from "./incidentEvent.service.js";
import { syncServiceStatus } from "./serviceHealth.service.js";
import { createNotifications, incidentRecipients } from "./notification.service.js";
import { triggerAnalysisAsync } from "./ai.service.js";
import { emitToWorkspace, alertPayload, incidentPayload } from "./realtime.service.js";






export const resolveService = async (workspaceId, { service, environment }) => {
  const doc = await Service.findOne({
    workspaceId,
    environment,
    name: new RegExp(`^${escapeRegex(service)}$`, "i"),
  });
  if (!doc) {
    throw new ApiError(404, `Service "${service}" (${environment}) is not registered in this workspace`);
  }
  return doc;
};

/**
 * Persist the alert, then attach it to the matching active incident or create one.
 * Race-safe: the partial unique index on Incident (workspace+service+fingerprint, isActive)
 * guarantees only one active incident per fingerprint, even under concurrent webhooks.
 */
export const processAlert = async (workspaceId, service, input, { rawPayload } = {}) => {
  const signature = input.fingerprint ? input.fingerprint.toLowerCase() : normalizeText(input.title);
  const fingerprint = buildFingerprint({
    workspaceId: String(workspaceId),
    serviceId: String(service._id),
    environment: service.environment,
    signature,
  });

  // 1. Always store the alert first (duplicates included)
  const alert = await Alert.create({
    workspaceId,
    serviceId: service._id,
    source: input.source,
    fingerprint,
    title: input.title,
    message: input.message,
    severity: input.severity,
    environment: service.environment,
    payload: rawPayload ?? input,
    receivedAt: new Date(),
  });

  // 2. Correlate
  const now = new Date();
  const attach = () =>
    Incident.findOneAndUpdate(
      { workspaceId, serviceId: service._id, fingerprint, isActive: true },
      { $inc: { alertCount: 1 }, $set: { lastAlertAt: now }, $push: { alertIds: alert._id } },
      { new: true }
    );

  let incident = await attach();
  let isNewIncident = false;

  if (!incident) {
    try {
      incident = await Incident.create({
        workspaceId,
        serviceId: service._id,
        title: input.title,
        description: input.message,
        severity: input.severity,
        fingerprint,
        alertIds: [alert._id],
        alertCount: 1,
        lastAlertAt: now,
      });
      isNewIncident = true;
    } catch (err) {
      if (err.code !== 11000) throw err;
      // Lost the race: another request just created it. Attach to that one.
      incident = await attach();
      if (!incident) throw new ApiError(409, "Concurrent incident update, please retry");
    }
  }

    // 3. Link back, timeline, service health
  await Alert.updateOne({ _id: alert._id }, { incidentId: incident._id, status: "PROCESSED" });
  alert.incidentId = incident._id;
  alert.status = "PROCESSED";

  await logEvent({
    workspaceId,
    incidentId: incident._id,
    eventType: isNewIncident ? "INCIDENT_CREATED" : "ALERT_ATTACHED",
    description: isNewIncident
      ? `Incident created from alert: ${input.title}`
      : `Alert attached (${incident.alertCount} total): ${input.title}`,
    metadata: { alertId: alert._id, source: input.source, severity: input.severity },
  });
  await syncServiceStatus(workspaceId, service._id);

  if (isNewIncident) {
    const recipients = await incidentRecipients(workspaceId, service);
    await createNotifications(workspaceId, recipients, {
      incidentId: incident._id,
      title: `New ${incident.severity} incident: ${incident.title}`,
      message: `${service.name} (${service.environment})`,
      type: "INCIDENT_NEW",
    });
  }

  // Live updates, only after every DB write above has succeeded
  emitToWorkspace(workspaceId, "alert:new", alertPayload(alert, service));
  emitToWorkspace(workspaceId, isNewIncident ? "incident:new" : "incident:updated", incidentPayload(incident));

  // Started last so incident:new always reaches clients before the AI's PENDING/COMPLETED updates
  if (isNewIncident) triggerAnalysisAsync(workspaceId, incident._id); // not awaited on purpose

  return { alert, incident, isNewIncident };
};

export const simulateAlert = async (workspaceId, { serviceId, scenario } = {}) => {
  let service;
  if (serviceId) {
    service = await Service.findOne({ _id: serviceId, workspaceId });
  } else {
    service =
      (await Service.findOne({ workspaceId, environment: "PRODUCTION" }).sort({ createdAt: 1 })) ||
      (await Service.findOne({ workspaceId }).sort({ createdAt: 1 }));
  }
  if (!service) throw new ApiError(404, "Create a service first to simulate alerts");

  const keys = Object.keys(SCENARIOS);
  const key = scenario || keys[Math.floor(Math.random() * keys.length)];
  const t = SCENARIOS[key];

  const input = {
    source: "simulator",
    title: t.title,
    message: t.message,
    severity: t.severity,
    fingerprint: key,
  };
  return processAlert(workspaceId, service, input, { rawPayload: { ...input, service: service.name } });
};

export const listAlerts = async (workspaceId, q) => {
  const { page, limit, status, severity, serviceId, incidentId } = q;
  const filter = { workspaceId };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (serviceId) filter.serviceId = serviceId;
  if (incidentId) filter.incidentId = incidentId;

  const [alerts, total] = await Promise.all([
    Alert.find(filter)
      .select("-payload")
      .sort({ receivedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("serviceId", "name environment")
      .populate("incidentId", "title status")
      .lean(),
    Alert.countDocuments(filter),
  ]);
  return { alerts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const getAlert = async (workspaceId, alertId) => {
  const alert = await Alert.findOne({ _id: alertId, workspaceId })
    .populate("serviceId", "name environment")
    .populate("incidentId", "title status");
  if (!alert) throw new ApiError(404, "Alert not found");
  return alert;
};

export const updateAlertStatus = async (workspaceId, alertId, status) => {
  const alert = await Alert.findOneAndUpdate({ _id: alertId, workspaceId }, { status }, { new: true });
  if (!alert) throw new ApiError(404, "Alert not found");
  return alert;
};