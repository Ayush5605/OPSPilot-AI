import { z } from "zod";
import { objectId } from "./common.validators.js";
import { ENVIRONMENTS, SERVICE_STATUS } from "../utils/constants.js";

const fields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500),
  environment: z.enum(ENVIRONMENTS),
  status: z.enum(SERVICE_STATUS),
  teamMembers: z.array(objectId).max(50),
};

export const createServiceSchema = {
  body: z.object({
    name: fields.name,
    description: fields.description.optional(),
    environment: fields.environment.default("PRODUCTION"),
    teamMembers: fields.teamMembers.optional(),
  }),
};

export const updateServiceSchema = {
  params: z.object({ workspaceId: objectId, serviceId: objectId }),
  body: z
    .object({
      name: fields.name.optional(),
      description: fields.description.optional(),
      environment: fields.environment.optional(),
      status: fields.status.optional(),
      teamMembers: fields.teamMembers.optional(),
    })
    .strict()
    .refine((d) => Object.keys(d).length > 0, "Provide at least one field"),
};

export const serviceIdSchema = {
  params: z.object({ workspaceId: objectId, serviceId: objectId }),
};

export const listServicesSchema = {
  query: z.object({
    environment: fields.environment.optional(),
    status: fields.status.optional(),
  }),
};