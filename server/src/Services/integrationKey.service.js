import crypto from "crypto";
import { IntegrationKey } from "../Models/IntegrationKey.model.js";
import { ApiError } from "../utils/ApiErrors.js";

export const hashKey = (key) => crypto.createHash("sha256").update(key).digest("hex");

export const createKey = async (workspaceId, userId, name) => {
  const key = `ops_${crypto.randomBytes(24).toString("hex")}`;
  const doc = await IntegrationKey.create({
    workspaceId,
    name,
    prefix: key.slice(0, 8),
    keyHash: hashKey(key),
    createdBy: userId,
  });
  // `key` is shown to the user exactly once
  return { id: doc._id, name: doc.name, prefix: doc.prefix, createdAt: doc.createdAt, key };
};

export const listKeys = (workspaceId) =>
  IntegrationKey.find({ workspaceId }).select("-keyHash").sort({ createdAt: -1 }).lean();

export const revokeKey = async (workspaceId, keyId) => {
  const doc = await IntegrationKey.findOneAndUpdate(
    { _id: keyId, workspaceId, revokedAt: null },
    { revokedAt: new Date() },
    { new: true }
  );
  if (!doc) throw new ApiError(404, "Active key not found");
};