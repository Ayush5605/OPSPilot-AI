import { z } from "zod";
import { objectId, paginationQuery } from "./common.validators.js";
import { SEVERITIES, INCIDENT_STATUS } from "../utils/constants.js";

const params = z.object({ workspaceId: objectId, incidentId: objectId });

export const incidentIdSchema = { params };

export const listIncidentsSchema = {
  query: paginationQuery.extend({
    status: z.enum(INCIDENT_STATUS).optional(),
    severity: z.enum(SEVERITIES).optional(),
    serviceId: objectId.optional(),
    assignedTo: objectId.optional(),
    search: z.string().trim().max(100).optional(),
    active: z.enum(["true", "false"]).optional(),
  }),
};

export const updateIncidentSchema = {
  params,
  body: z
    .object({
      title: z.string().trim().min(2).max(300).optional(),
      description: z.string().trim().max(5000).optional(),
      severity: z.enum(SEVERITIES).optional(),
      status: z.enum(INCIDENT_STATUS).optional(),
    })
    .strict()
    .refine((d) => Object.keys(d).length > 0, "Provide at least one field"),
};

export const assignSchema = {
  params,
  body: z.object({ userId: objectId.nullable() }), // null = unassign
};

export const noteSchema = {
  params,
  body: z.object({ note: z.string().trim().max(1000).optional() }).default({}),
};