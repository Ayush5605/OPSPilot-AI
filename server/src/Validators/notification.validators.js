import { z } from "zod";
import { objectId, paginationQuery } from "./common.validators.js";

export const listNotificationsSchema = {
  query: paginationQuery.extend({ unread: z.enum(["true", "false"]).optional() }),
};

export const notificationIdSchema = {
  params: z.object({ workspaceId: objectId, notificationId: objectId }),
};