import mongoose from "mongoose";

const integrationKeySchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    name: { type: String, required: true, trim: true },
    prefix: { type: String, required: true },            // first chars, shown in UI
    keyHash: { type: String, required: true, unique: true }, // SHA-256 of the full key
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    lastUsedAt: Date,
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

integrationKeySchema.index({ workspaceId: 1 });

export const IntegrationKey = mongoose.model("IntegrationKey", integrationKeySchema);