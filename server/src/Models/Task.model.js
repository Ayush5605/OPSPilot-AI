import mongoose from "mongoose";
import { TASK_PRIORITY, TASK_STATUS } from "../utils/constants.js";

const taskSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", default: null },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    priority: { type: String, enum: TASK_PRIORITY, default: "MEDIUM" },
    status: { type: String, enum: TASK_STATUS, default: "TODO" },
    dueDate: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

taskSchema.index({ workspaceId: 1, status: 1, assignedTo: 1 });
taskSchema.index({ workspaceId: 1, incidentId: 1 });

export const Task = mongoose.model("Task", taskSchema);