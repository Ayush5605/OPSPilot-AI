import mongoose from "mongoose";
import { EVENT_TYPES } from "../utils/constants.js";

const incidentEventSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = system
    eventType: { type: String, enum: EVENT_TYPES, required: true },
    description: { type: String, default: "" },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

incidentEventSchema.index({ workspaceId: 1, incidentId: 1, createdAt: 1 });

export const  IncidentEvent = mongoose.model("IncidentEvent", incidentEventSchema);