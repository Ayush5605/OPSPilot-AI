import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import * as svc from "../Services/workspace.service.js";

export const create = asyncHandler(async (req, res) => {
  const workspace = await svc.createWorkspace(req.user, req.body);
  sendResponse(res, 201, "Workspace created", { workspace });
});

export const list = asyncHandler(async (req, res) => {
  const workspaces = await svc.listUserWorkspaces(req.user._id);
  sendResponse(res, 200, "Workspaces fetched", { workspaces });
});

export const getOne = asyncHandler(async (req, res) => {
  const workspace = await svc.getWorkspace(req.workspaceId);
  sendResponse(res, 200, "Workspace fetched", { workspace, role: req.membership.role });
});

export const update = asyncHandler(async (req, res) => {
  const workspace = await svc.updateWorkspace(req.workspaceId, req.body);
  sendResponse(res, 200, "Workspace updated", { workspace });
});

export const remove = asyncHandler(async (req, res) => {
  await svc.deleteWorkspace(req.workspaceId);
  sendResponse(res, 200, "Workspace deleted");
});

export const members = asyncHandler(async (req, res) => {
  const list = await svc.listMembers(req.workspaceId);
  sendResponse(res, 200, "Members fetched", { members: list });
});

export const addMember = asyncHandler(async (req, res) => {
  const member = await svc.addMember(req.workspaceId, req.membership, req.body);
  sendResponse(res, 201, "Member added", { member });
});

export const updateMemberRole = asyncHandler(async (req, res) => {
  const m = await svc.updateMemberRole(req.workspaceId, req.membership, req.params.userId, req.body.role);
  sendResponse(res, 200, "Member role updated", { userId: m.userId, role: m.role });
});

export const removeMember = asyncHandler(async (req, res) => {
  await svc.removeMember(req.workspaceId, req.membership, req.user._id, req.params.userId);
  sendResponse(res, 200, "Member removed");
});