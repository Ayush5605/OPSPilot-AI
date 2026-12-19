import mongoose from "mongoose";
import { ENVIRONMENTS, SERVICE_STATUS } from "../utils/constants.js";

const serviceSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", maxlength: 500 },
    environment: { type: String, enum: ENVIRONMENTS, default: "PRODUCTION" },
    status: { type: String, enum: SERVICE_STATUS, default: "UNKNOWN" },
    teamMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

serviceSchema.index({ workspaceId: 1, name: 1, environment: 1 }, { unique: true });

export const Service = mongoose.model("Service", serviceSchema);