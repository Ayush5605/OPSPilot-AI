import { IncidentEvent } from "../Models/IncidentEvent.model.js";

export const logEvent = ({ workspaceId, incidentId, actorId = null, eventType, description = "", metadata = {} }) =>
  IncidentEvent.create({ workspaceId, incidentId, actorId, eventType, description, metadata });