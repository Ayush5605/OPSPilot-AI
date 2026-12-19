import { z } from "zod";
import { objectId } from "./common.validators.js";

export const createKeySchema = {
  body: z.object({ name: z.string().trim().min(2).max(60) }),
};

export const keyIdSchema = {
  params: z.object({ workspaceId: objectId, keyId: objectId }),
};