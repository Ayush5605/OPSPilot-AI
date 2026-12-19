import { Notification } from "../Models/Notification.model.js";
import { Membership } from "../Models/Membership.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { emitToUser, notificationPayload } from "./realtime.service.js";


/**
 * Create one notification per unique user. Never throws: a failed
 * notification must not break the operation that triggered it.
 */
export const createNotifications = async (workspaceId, userIds, { incidentId = null, title, message = "", type = "INFO" }) => {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  if (!unique.length) return [];
  try {
    const docs = await Notification.insertMany(
      unique.map((userId) => ({ workspaceId, userId, incidentId, title, message, type }))
    );
    docs.forEach((d) => emitToUser(d.userId, "notification:new", notificationPayload(d)));
    return docs;
  } catch (err) {
    console.error("Notification creation failed:", err.message);
    return [];
  }
};

// Service team members + workspace OWNER/ADMIN, restricted to real members of this workspace
export const incidentRecipients = async (workspaceId, service) => {
  const members = await Membership.find({
    workspaceId,
    $or: [{ role: { $in: ["OWNER", "ADMIN"] } }, { userId: { $in: service.teamMembers || [] } }],
  })
    .select("userId")
    .lean();
  return members.map((m) => m.userId);
};

export const listNotifications = async (workspaceId, userId, { page, limit, unread }) => {
  const filter = { workspaceId, userId };
  if (unread === "true") filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ workspaceId, userId, isRead: false }),
  ]);
  return { notifications, unreadCount, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const markRead = async (workspaceId, userId, notificationId) => {
  const n = await Notification.findOneAndUpdate(
    { _id: notificationId, workspaceId, userId }, // users can only touch their own
    { isRead: true },
    { new: true }
  );
  if (!n) throw new ApiError(404, "Notification not found");
  return n;
};

export const markAllRead = async (workspaceId, userId) => {
  const r = await Notification.updateMany({ workspaceId, userId, isRead: false }, { isRead: true });
  return { updated: r.modifiedCount };
};