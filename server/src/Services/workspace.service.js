import crypto from "crypto";
import { Workspace } from "../Models/Workspace.model.js";
import { Membership } from "../Models/Membership.model.js";
import { User } from "../Models/User.model.js";
import { Service } from "../Models/Service.model.js";
import { Alert } from "../Models/Alert.model.js";
import { Incident } from "../Models/Incident.model.js";
import { IncidentEvent } from "../Models/IncidentEvent.model.js";
import { Task } from "../Models/Task.model.js";
import { Notification } from "../Models/Notification.model.js";
import { IntegrationKey } from "../Models/IntegrationKey.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { removeUserFromWorkspaceRoom, closeWorkspaceRoom } from "./realtime.service.js";

const makeSlug = (name) => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `${base || "workspace"}-${crypto.randomBytes(3).toString("hex")}`;
};

export const createWorkspace = async (user, { name, description }) => {
  const workspace = await Workspace.create({
    name,
    description,
    slug: makeSlug(name),
    ownerId: user._id,
  });
  try {
    await Membership.create({ workspaceId: workspace._id, userId: user._id, role: "OWNER" });
  } catch (err) {
    await Workspace.findByIdAndDelete(workspace._id); // don't leave an ownerless workspace
    throw err;
  }
  return workspace;
};

export const listUserWorkspaces = async (userId) => {
  const memberships = await Membership.find({ userId }).populate("workspaceId").lean();
  return memberships
    .filter((m) => m.workspaceId) // skip dangling references
    .map((m) => ({ ...m.workspaceId, role: m.role }));
};

export const getWorkspace = async (workspaceId) => {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new ApiError(404, "Workspace not found");
  return workspace;
};

export const updateWorkspace = async (workspaceId, updates) => {
  const workspace = await Workspace.findByIdAndUpdate(workspaceId, updates, {
    new: true,
    runValidators: true,
  });
  if (!workspace) throw new ApiError(404, "Workspace not found");
  return workspace;
};

export const deleteWorkspace = async (workspaceId) => {
  // Cascade: remove everything this workspace owns
  await Promise.all([
    Service.deleteMany({ workspaceId }),
    Alert.deleteMany({ workspaceId }),
    Incident.deleteMany({ workspaceId }),
    IncidentEvent.deleteMany({ workspaceId }),
    Task.deleteMany({ workspaceId }),
    Notification.deleteMany({ workspaceId }),
    IntegrationKey.deleteMany({ workspaceId }),
    Membership.deleteMany({ workspaceId }),
  ]);
  await Workspace.findByIdAndDelete(workspaceId);
  closeWorkspaceRoom(workspaceId);
};

// ---------- Members ----------

export const listMembers = async (workspaceId) => {
  const members = await Membership.find({ workspaceId }).populate("userId", "name email avatar").lean();
  return members.map((m) => ({
    userId: m.userId?._id,
    name: m.userId?.name,
    email: m.userId?.email,
    avatar: m.userId?.avatar,
    role: m.role,
    joinedAt: m.joinedAt,
  }));
};

export const addMember = async (workspaceId, actorMembership, { email, role }) => {
  if (role === "ADMIN" && actorMembership.role !== "OWNER") {
    throw new ApiError(403, "Only the workspace owner can add admins");
  }
  const user = await User.findOne({ email, isActive: true });
  if (!user) throw new ApiError(404, "No registered user with that email");

  try {
    await Membership.create({ workspaceId, userId: user._id, role });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, "User is already a member");
    throw err;
  }
  return { userId: user._id, name: user.name, email: user.email, role };
};

export const updateMemberRole = async (workspaceId, actorMembership, targetUserId, newRole) => {
  const target = await Membership.findOne({ workspaceId, userId: targetUserId });
  if (!target) throw new ApiError(404, "Member not found");
  if (target.role === "OWNER") throw new ApiError(403, "The owner's role cannot be changed");

  const touchesAdmin = target.role === "ADMIN" || newRole === "ADMIN";
  if (touchesAdmin && actorMembership.role !== "OWNER") {
    throw new ApiError(403, "Only the workspace owner can grant or revoke admin");
  }

  target.role = newRole;
  await target.save();
  return target;
};

export const removeMember = async (workspaceId, actorMembership, actorUserId, targetUserId) => {
  const target = await Membership.findOne({ workspaceId, userId: targetUserId });
  if (!target) throw new ApiError(404, "Member not found");
  if (target.role === "OWNER") throw new ApiError(403, "The owner cannot be removed");

  const isSelf = actorUserId.toString() === targetUserId.toString();
  if (!isSelf) {
    if (actorMembership.role !== "OWNER" && actorMembership.role !== "ADMIN") {
      throw new ApiError(403, "Requires ADMIN role or higher");
    }
    if (target.role === "ADMIN" && actorMembership.role !== "OWNER") {
      throw new ApiError(403, "Only the workspace owner can remove admins");
    }
  }
  await target.deleteOne();
  removeUserFromWorkspaceRoom(targetUserId, workspaceId);
  // TODO later: unassign their open incidents/tasks
};