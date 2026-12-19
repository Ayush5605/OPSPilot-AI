import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/alert.service.js";

const respond = (res, { alert, incident, isNewIncident }) =>
  sendResponse(
    res,
    201,
    isNewIncident ? "Alert received, new incident created" : "Alert received, attached to existing incident",
    {
      alert: { id: alert._id, status: alert.status, severity: alert.severity },
      incident: { id: incident._id, status: incident.status, severity: incident.severity, alertCount: incident.alertCount },
      isNewIncident,
    }
  );

// Used by BOTH the authenticated endpoint and the webhook.
// req.workspaceId comes from workspaceAccess or integrationAuth, never from the body.
export const ingest = asyncHandler(async (req, res) => {
  const service = await svc.resolveService(req.workspaceId, req.body);
  const result = await svc.processAlert(req.workspaceId, service, req.body, { rawPayload: req.rawBody });
  respond(res, result);
});

export const simulate = asyncHandler(async (req, res) => {
  respond(res, await svc.simulateAlert(req.workspaceId, req.body));
});

export const list = asyncHandler(async (req, res) => {
  const data = await svc.listAlerts(req.workspaceId, req.validated.query);
  sendResponse(res, 200, "Alerts fetched", data);
});

export const getOne = asyncHandler(async (req, res) => {
  const alert = await svc.getAlert(req.workspaceId, req.params.alertId);
  sendResponse(res, 200, "Alert fetched", { alert });
});

export const update = asyncHandler(async (req, res) => {
  const alert = await svc.updateAlertStatus(req.workspaceId, req.params.alertId, req.body.status);
  sendResponse(res, 200, "Alert updated", { alert });
});