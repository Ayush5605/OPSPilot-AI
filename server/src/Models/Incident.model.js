import mongoose from "mongoose";
import { SEVERITIES, INCIDENT_STATUS } from "../utils/constants.js";

const incidentSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, default: "", maxlength: 5000 },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: INCIDENT_STATUS, default: "OPEN" },

    // dedup support
    fingerprint: { type: String, required: true },
    isActive: { type: Boolean, default: true }, // false once RESOLVED/CLOSED
    alertCount: { type: Number, default: 1 },
    lastAlertAt: { type: Date, default: Date.now },

    alertIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Alert" }],
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = system

        aiStatus: { type: String, enum: ["NONE", "PENDING", "COMPLETED", "FAILED"], default: "NONE" },
    aiRequestedAt: Date,
    aiError: String,
    aiAnalysis: {
      summary: String,
      probableCauses: [String],
      recommendations: [String],
      confidence: Number,
      suggestedSeverity: String, // advisory only, never overwrites `severity`
      model: String,
      generatedAt: Date,
    },

    acknowledgedAt: Date,
    resolvedAt: Date,
    escalatedAt: Date,
  },
  { timestamps: true }
);

incidentSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });
incidentSchema.index({ workspaceId: 1, severity: 1, status: 1 });
incidentSchema.index({ workspaceId: 1, serviceId: 1, status: 1 });
incidentSchema.index({ workspaceId: 1, createdAt: -1 });
incidentSchema.index({ workspaceId: 1, resolvedAt: 1 });

// Race-safe dedup: only ONE active incident per workspace+service+fingerprint
incidentSchema.index(
  { workspaceId: 1, serviceId: 1, fingerprint: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

export const Incident = mongoose.model("Incident", incidentSchema);