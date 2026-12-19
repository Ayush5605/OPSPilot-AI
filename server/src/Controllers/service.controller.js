import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/service.service.js";

export const create = asyncHandler(async (req, res) => {
  const service = await svc.createService(req.workspaceId, req.body);
  sendResponse(res, 201, "Service created", { service });
});

export const list = asyncHandler(async (req, res) => {
  const services = await svc.listServices(req.workspaceId, req.validated?.query);
  sendResponse(res, 200, "Services fetched", { services });
});

export const getOne = asyncHandler(async (req, res) => {
  const service = await svc.getService(req.workspaceId, req.params.serviceId);
  sendResponse(res, 200, "Service fetched", { service });
});

export const update = asyncHandler(async (req, res) => {
  const service = await svc.updateService(req.workspaceId, req.params.serviceId, req.body);
  sendResponse(res, 200, "Service updated", { service });
});

export const remove = asyncHandler(async (req, res) => {
  await svc.deleteService(req.workspaceId, req.params.serviceId);
  sendResponse(res, 200, "Service deleted");
});