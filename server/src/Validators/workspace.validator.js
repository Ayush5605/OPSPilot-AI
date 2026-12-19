import { z } from "zod";
import { objectId } from "./common.validators.js";

export const createWorkspaceSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional(),
  }),
};

export const updateWorkspaceSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(500).optional(),
    })
    .strict()
    .refine((d) => Object.keys(d).length > 0, "Provide at least one field"),
};

export const addMemberSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email(),
    role: z.enum(["ADMIN", "ENGINEER", "VIEWER"]).default("ENGINEER"),
  }),
};

export const updateMemberRoleSchema = {
  body: z.object({ role: z.enum(["ADMIN", "ENGINEER", "VIEWER"]) }),
  params: z.object({ workspaceId: objectId, userId: objectId }),
};