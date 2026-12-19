import { Incident } from "../Models/Incident.model.js";
import { Service } from "../Models/Service.model.js";
import { env } from "../Config/env.js";
import { logEvent } from "./incidentEvent.service.js";
import { createNotifications, incidentRecipients } from "./notification.service.js";
import { emitToWorkspace, incidentPayload } from "./realtime.service.js";

const BATCH = 50;

export const escalateOverdueIncidents = async () => {
  let escalated = 0;

  for (const [severity, minutes] of Object.entries(env.escalationMinutes)) {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);

    const candidates = await Incident.find({
      severity,
      status: "OPEN",
      isActive: true,
      escalatedAt: null, // matches missing or null
      createdAt: { $lte: cutoff },
    })
      .select("_id")
      .limit(BATCH)
      .lean();

    for (const { _id } of candidates) {
      try {
        // Atomic claim: only one tick/instance wins; also re-checks it is still unacknowledged
        const claimed = await Incident.findOneAndUpdate(
          { _id, severity, status: "OPEN", isActive: true, escalatedAt: null },
          { $set: { escalatedAt: new Date() } },
          { new: true }
        );
        if (!claimed) continue;

        const workspaceId = claimed.workspaceId;
        const waited = Math.round((Date.now() - claimed.createdAt.getTime()) / 60000);

        await logEvent({
          workspaceId,
          incidentId: claimed._id,
          eventType: "INCIDENT_ESCALATED",
          description: `Escalated: still unacknowledged after ${waited} minutes`,
          metadata: { severity, thresholdMinutes: minutes, minutesUnacknowledged: waited },
        });

        const service = await Service.findOne({ _id: claimed.serviceId, workspaceId }).select("name environment teamMembers");
        const recipients = service ? await incidentRecipients(workspaceId, service) : [];
        await createNotifications(workspaceId, [...recipients, claimed.assignedTo], {
          incidentId: claimed._id,
          title: `ESCALATED: ${claimed.title}`,
          message: `${severity} incident unacknowledged for ${waited} min${service ? ` (${service.name})` : ""}`,
          type: "INCIDENT_ESCALATED",
        });

        const payload = incidentPayload(claimed);
        emitToWorkspace(workspaceId, "incident:updated", payload);
        emitToWorkspace(workspaceId, "incident:escalated", payload);
        escalated++;
      } catch (err) {
        console.error(`Escalation failed for incident ${_id}:`, err.message); // one failure must not stop the rest
      }
    }
  }
  return escalated;
};