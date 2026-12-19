import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/task.service.js";

export const create = asyncHandler(async (req, res) => {
  const task = await svc.createTask(req.workspaceId, req.user._id, req.body);
  sendResponse(res, 201, "Task created", { task });
});

// workspaceId and incidentId both come from the URL, never the body
export const createFromIncident = asyncHandler(async (req, res) => {
  const task = await svc.createTask(req.workspaceId, req.user._id, {
    ...req.body,
    incidentId: req.params.incidentId,
  });
  sendResponse(res, 201, "Task created from incident", { task });
});

export const list = asyncHandler(async (req, res) => {
  const data = await svc.listTasks(req.workspaceId, req.user._id, req.validated.query);
  sendResponse(res, 200, "Tasks fetched", data);
});

export const getOne = asyncHandler(async (req, res) => {
  const task = await svc.getTask(req.workspaceId, req.params.taskId);
  sendResponse(res, 200, "Task fetched", { task });
});

export const update = asyncHandler(async (req, res) => {
  const task = await svc.updateTask(req.workspaceId, req.params.taskId, req.user._id, req.body);
  sendResponse(res, 200, "Task updated", { task });
});

export const remove = asyncHandler(async (req, res) => {
  await svc.deleteTask(req.workspaceId, req.params.taskId, req.user._id, req.membership);
  sendResponse(res, 200, "Task deleted");
});