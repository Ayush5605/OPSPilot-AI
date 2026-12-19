import { z } from "zod";
import { objectId, paginationQuery } from "./common.validators.js";
import { TASK_PRIORITY, TASK_STATUS } from "../utils/constants.js";

// Accepts ISO strings ("2026-12-25" or full timestamps) or null; invalid dates are rejected
const dueDate = z
  .preprocess((v) => (typeof v === "string" ? new Date(v) : v), z.date().nullable())
  .optional();

const taskFields = {
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000),
  assignedTo: objectId.nullable(),
  priority: z.enum(TASK_PRIORITY),
  status: z.enum(TASK_STATUS),
};

export const createTaskSchema = {
  body: z.object({
    title: taskFields.title,
    description: taskFields.description.optional(),
    incidentId: objectId.optional(),
    assignedTo: taskFields.assignedTo.optional(),
    priority: taskFields.priority.optional(),
    dueDate,
  }),
};

export const createTaskFromIncidentSchema = {
  params: z.object({ workspaceId: objectId, incidentId: objectId }),
  body: z.object({
    title: taskFields.title,
    description: taskFields.description.optional(),
    assignedTo: taskFields.assignedTo.optional(),
    priority: taskFields.priority.optional(), // defaults from incident severity
    dueDate,
  }),
};

export const listTasksSchema = {
  query: paginationQuery.extend({
    status: taskFields.status.optional(),
    priority: taskFields.priority.optional(),
    assignedTo: objectId.optional(),
    incidentId: objectId.optional(),
    mine: z.enum(["true", "false"]).optional(),
  }),
};

const params = z.object({ workspaceId: objectId, taskId: objectId });
export const taskIdSchema = { params };

export const updateTaskSchema = {
  params,
  body: z
    .object({
      title: taskFields.title.optional(),
      description: taskFields.description.optional(),
      assignedTo: taskFields.assignedTo.optional(),
      priority: taskFields.priority.optional(),
      status: taskFields.status.optional(),
      dueDate,
    })
    .strict()
    .refine((d) => Object.keys(d).length > 0, "Provide at least one field"),
};