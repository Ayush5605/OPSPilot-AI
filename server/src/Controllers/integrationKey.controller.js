import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/integrationKey.service.js";

export const create = asyncHandler(async (req, res) => {
  const key = await svc.createKey(req.workspaceId, req.user._id, req.body.name);
  sendResponse(res, 201, "Integration key created. Copy it now, it will not be shown again.", { key });
});

export const list = asyncHandler(async (req, res) => {
  const keys = await svc.listKeys(req.workspaceId);
  sendResponse(res, 200, "Integration keys fetched", { keys });
});

export const revoke = asyncHandler(async (req, res) => {
  await svc.revokeKey(req.workspaceId, req.params.keyId);
  sendResponse(res, 200, "Integration key revoked");
});