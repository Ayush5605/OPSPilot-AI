import { Incident } from "../Models/Incident.model.js";
import { Service } from "../Models/Service.model.js";
import { emitToWorkspace } from "./realtime.service.js";

// at the end of syncServiceStatus, after the Service.updateOne(...):


// Deterministic health: any active CRITICAL incident => DOWN, any other active => DEGRADED.
// (No uptime percentages are claimed, just current state.)
export const syncServiceStatus = async (workspaceId, serviceId) => {
  const active = await Incident.find({ workspaceId, serviceId, isActive: true }).select("severity").lean();
  let status = "HEALTHY";
  if (active.some((i) => i.severity === "CRITICAL")) status = "DOWN";
  else if (active.length) status = "DEGRADED";
  await Service.updateOne({ _id: serviceId, workspaceId }, { status });
  emitToWorkspace(workspaceId, "service:updated", { id: String(serviceId), status });
};