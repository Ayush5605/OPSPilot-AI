import mongoose from "mongoose";
import { ENVIRONMENTS, SEVERITIES, ALERT_STATUS } from "../utils/constants.js";

const alertSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    source: { type: String, required: true, trim: true },
    fingerprint: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    message: { type: String, default: "", maxlength: 5000 },
    severity: { type: String, enum: SEVERITIES, required: true },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    status: { type: String, enum: ALERT_STATUS, default: "NEW" },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} }, // raw original payload
    receivedAt: { type: Date, default: Date.now },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

alertSchema.index({ workspaceId: 1, receivedAt: -1 });
alertSchema.index({ workspaceId: 1, fingerprint: 1 });
alertSchema.index({ incidentId: 1 });

export const Alert = mongoose.model("Alert", alertSchema);