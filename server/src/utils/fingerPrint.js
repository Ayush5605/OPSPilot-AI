import crypto from "crypto";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

// Collapse volatile parts so "timeout after 31s on req 9981" and "... 42s on req 12"
// produce the same signature.
export const normalizeText = (s = "") =>
  s.toLowerCase().replace(UUID, "<uuid>").replace(/0x[0-9a-f]+/g, "<hex>")
    .replace(/\d+/g, "<n>").replace(/\s+/g, " ").trim();

export const buildFingerprint = ({ workspaceId, serviceId, environment, signature }) =>
  crypto.createHash("sha256")
    .update([workspaceId, serviceId, environment, signature].join("|"))
    .digest("hex");