import { IntegrationKey } from "../Models/IntegrationKey.model.js";
import { hashKey } from "../Services/integrationKey.service.js";
import { ApiError } from "../utils/ApiErrors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Accepts the key via `x-api-key` header (preferred, stays out of logs) or URL path.
export const integrationAuth = asyncHandler(async (req, res, next) => {
  const key = req.headers["x-api-key"] || req.params.integrationKey;
  if (!key || typeof key !== "string") throw new ApiError(401, "Integration key required");

  const doc = await IntegrationKey.findOne({ keyHash: hashKey(key), revokedAt: null });
  if (!doc) throw new ApiError(401, "Invalid or revoked integration key");

  req.workspaceId = doc.workspaceId; // workspace comes from the key, never from the client
  req.integrationKey = doc;
  IntegrationKey.updateOne({ _id: doc._id }, { lastUsedAt: new Date() }).catch(() => {});
  next();
});