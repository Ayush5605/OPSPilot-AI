import { Task } from "../Models/Task.model.js";
import { Incident } from "../Models/Incident.model.js";
import { Membership } from "../Models/Membership.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { ROLE_RANK } from "../utils/constants.js";
import { logEvent } from "./incidentEvent.service.js";
import { createNotifications } from "./notification.service.js";

const SEVERITY_TO_PRIORITY = { CRITICAL: "URGENT", HIGH: "HIGH", MEDIUM: "MEDIUM", LOW: "LOW" };

const populateRefs = [
  { path: "assignedTo", select: "name email avatar" },
  { path: "createdBy", select: "name email" },
  { path: "incidentId", select: "title status severity" },
];

const assertAssignee = async (workspaceId, userId) => {
  if (!userId) return;
  const m = await Membership.findOne({ workspaceId, userId });
  if (!m) throw new ApiError(400, "Assignee is not a member of this workspace");
  if (ROLE_RANK[m.role] < ROLE_RANK.ENGINEER) throw new ApiError(400, "Viewers cannot be assigned tasks");
};

const getIncidentOrThrow = async (workspaceId, incidentId) => {
  const incident = await Incident.findOne({ _id: incidentId, workspaceId }).select("title severity status").lean();
  if (!incident) throw new ApiError(404, "Incident not found");
  return incident;
};

const notifyAssignee = (workspaceId, task, actorId) => {
  if (!task.assignedTo || String(task.assignedTo) === String(actorId)) return Promise.resolve();
  return createNotifications(workspaceId, [task.assignedTo], {
    incidentId: task.incidentId,
    title: "Task assigned to you",
    message: task.title,
    type: "TASK_ASSIGNED",
  });
};

export const createTask = async (workspaceId, actorId, data) => {
  let incident = null;
  if (data.incidentId) incident = await getIncidentOrThrow(workspaceId, data.incidentId);
  await assertAssignee(workspaceId, data.assignedTo);

  const task = await Task.create({
    workspaceId,
    incidentId: data.incidentId || null,
    title: data.title,
    description: data.description,
    assignedTo: data.assignedTo || null,
    priority: data.priority || (incident ? SEVERITY_TO_PRIORITY[incident.severity] : "MEDIUM"),
    dueDate: data.dueDate || undefined,
    createdBy: actorId,
  });

  if (incident) {
    await logEvent({
      workspaceId,
      incidentId: incident._id,
      actorId,
      eventType: "TASK_CREATED",
      description: `Task created: ${task.title}`,
      metadata: { taskId: task._id, assignedTo: task.assignedTo, priority: task.priority },
    });
  }
  await notifyAssignee(workspaceId, task, actorId);
  return Task.findById(task._id).populate(populateRefs);
};

export const listTasks = async (workspaceId, userId, q) => {
  const { page, limit, status, priority, assignedTo, incidentId, mine } = q;
  const filter = { workspaceId };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (incidentId) filter.incidentId = incidentId;
  if (mine === "true") filter.assignedTo = userId;
  else if (assignedTo) filter.assignedTo = assignedTo;

  const [tasks, total] = await Promise.all([
    Task.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate(populateRefs).lean(),
    Task.countDocuments(filter),
  ]);
  return { tasks, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const getTask = async (workspaceId, taskId) => {
  const task = await Task.findOne({ _id: taskId, workspaceId }).populate(populateRefs);
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const updateTask = async (workspaceId, taskId, actorId, updates) => {
  const task = await Task.findOne({ _id: taskId, workspaceId });
  if (!task) throw new ApiError(404, "Task not found");

  const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;
  const previousStatus = task.status;

  if (updates.assignedTo !== undefined && String(updates.assignedTo) !== previousAssignee) {
    await assertAssignee(workspaceId, updates.assignedTo);
  }

  Object.assign(task, updates);
  await task.save();

  const newAssignee = task.assignedTo ? String(task.assignedTo) : null;
  if (newAssignee && newAssignee !== previousAssignee) await notifyAssignee(workspaceId, task, actorId);

  if (task.incidentId && task.status === "DONE" && previousStatus !== "DONE") {
    await logEvent({
      workspaceId,
      incidentId: task.incidentId,
      actorId,
      eventType: "TASK_COMPLETED",
      description: `Task completed: ${task.title}`,
      metadata: { taskId: task._id },
    });
  }
  return Task.findById(task._id).populate(populateRefs);
};

export const deleteTask = async (workspaceId, taskId, actorId, actorMembership) => {
  const task = await Task.findOne({ _id: taskId, workspaceId });
  if (!task) throw new ApiError(404, "Task not found");

  const isCreator = String(task.createdBy) === String(actorId);
  if (!isCreator && ROLE_RANK[actorMembership.role] < ROLE_RANK.ADMIN) {
    throw new ApiError(403, "Only the task creator or an admin can delete this task");
  }
  await task.deleteOne();
};