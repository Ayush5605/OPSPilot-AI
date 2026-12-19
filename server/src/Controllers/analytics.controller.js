import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/analytics.service.js";

export const overview = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "Overview fetched", await svc.overview(req.workspaceId, req.validated.query));
});

export const incidents = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "Incident trends fetched", await svc.incidentTrends(req.workspaceId, req.validated.query));
});

export const services = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "Service summary fetched", await svc.serviceReliability(req.workspaceId, req.validated.query));
});

export const mttr = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "MTTR fetched", await svc.mttrReport(req.workspaceId, req.validated.query));
});