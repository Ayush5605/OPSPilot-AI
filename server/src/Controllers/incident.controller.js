import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/incident.service.js";
import { analyzeIncident } from "../Services/ai.service.js";

export const analyze = asyncHandler(async (req, res) => {
  const incident = await analyzeIncident(req.workspaceId, req.params.incidentId, req.user._id);
  sendResponse(res, 200, "AI analysis completed", {
    aiStatus: incident.aiStatus,
    aiAnalysis: incident.aiAnalysis,
  });
});

export const list = asyncHandler(async (req, res) => {
  const data = await svc.listIncidents(req.workspaceId, req.validated.query);
  sendResponse(res, 200, "Incidents fetched", data);
});

export const getOne = asyncHandler(async (req, res) => {
  const incident = await svc.getIncident(req.workspaceId, req.params.incidentId);
  sendResponse(res, 200, "Incident fetched", { incident });
});

export const update = asyncHandler(async (req, res) => {
  const incident = await svc.updateIncident(req.workspaceId, req.params.incidentId, req.user._id, req.body);
  sendResponse(res, 200, "Incident updated", { incident });
});

const transition = (status, message) =>
  asyncHandler(async (req, res) => {
    const incident = await svc.transitionIncident(req.workspaceId, req.params.incidentId, status, req.user._id, {
      note: req.body?.note,
    });
    sendResponse(res, 200, message, { incident });
  });

export const acknowledge = transition("ACKNOWLEDGED", "Incident acknowledged");
export const resolve = transition("RESOLVED", "Incident resolved");
export const close = transition("CLOSED", "Incident closed");

export const assign = asyncHandler(async (req, res) => {
  const incident = await svc.assignIncident(req.workspaceId, req.params.incidentId, req.user._id, req.body.userId);
  sendResponse(res, 200, "Incident assignment updated", { incident });
});

export const events = asyncHandler(async (req, res) => {
  const events = await svc.listEvents(req.workspaceId, req.params.incidentId);
  sendResponse(res, 200, "Timeline fetched", { events });
});