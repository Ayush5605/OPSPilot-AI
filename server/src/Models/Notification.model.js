import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", default: null },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    type: { type: String, default: "INFO" }, // INCIDENT_NEW, INCIDENT_ASSIGNED, ESCALATION...
    isRead: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ workspaceId: 1, userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model("Notification", notificationSchema);