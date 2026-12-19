import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/notification.service.js";

export const list = asyncHandler(async (req, res) => {
  const data = await svc.listNotifications(req.workspaceId, req.user._id, req.validated.query);
  sendResponse(res, 200, "Notifications fetched", data);
});

export const read = asyncHandler(async (req, res) => {
  const notification = await svc.markRead(req.workspaceId, req.user._id, req.params.notificationId);
  sendResponse(res, 200, "Notification marked as read", { notification });
});

export const readAll = asyncHandler(async (req, res) => {
  const data = await svc.markAllRead(req.workspaceId, req.user._id);
  sendResponse(res, 200, "All notifications marked as read", data);
});