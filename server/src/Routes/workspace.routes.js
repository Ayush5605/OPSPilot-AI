import { Router } from "express";
import { authenticate } from "../Middlewares/auth.middleware.js";
import { workspaceAccess } from "../Middlewares/workspace.middleware.js";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/workspace.validator.js";
import * as c from "../Controllers/workspace.controller.js";
import serviceRoutes from "./service.routes.js";
import integrationKeyRoutes from "./integrationKey.routes.js";
import alertRoutes from "./alert.routes.js";
import incidentRoutes from "./incident.routes.js";
import taskRoutes from "./task.routes.js";
import notificationRoutes from "./notification.routes.js";
import analyticsRoutes from "./analytics.routes.js";

const router = Router();

router.use(authenticate); // everything below requires login

router.post("/", validate(v.createWorkspaceSchema), c.create);
router.get("/", c.list);

// Everything with :workspaceId goes through membership check
router.get("/:workspaceId", workspaceAccess, c.getOne);
router.patch("/:workspaceId", workspaceAccess, requireRole("ADMIN"), validate(v.updateWorkspaceSchema), c.update);
router.delete("/:workspaceId", workspaceAccess, requireRole("OWNER"), c.remove);

router.get("/:workspaceId/members", workspaceAccess, c.members);
router.post("/:workspaceId/members", workspaceAccess, requireRole("ADMIN"), validate(v.addMemberSchema), c.addMember);
router.patch("/:workspaceId/members/:userId", workspaceAccess, requireRole("ADMIN"), validate(v.updateMemberRoleSchema), c.updateMemberRole);
router.delete("/:workspaceId/members/:userId", workspaceAccess, c.removeMember); // self-leave allowed; service enforces rest

// Sub-resources: every one inherits the membership check
router.use("/:workspaceId/services", workspaceAccess, serviceRoutes);
router.use("/:workspaceId/integration-keys", workspaceAccess, integrationKeyRoutes);
router.use("/:workspaceId/alerts", workspaceAccess, alertRoutes);
router.use("/:workspaceId/incidents", workspaceAccess, incidentRoutes);
router.use("/:workspaceId/tasks", workspaceAccess, taskRoutes);
router.use("/:workspaceId/notifications", workspaceAccess, notificationRoutes);
router.use("/:workspaceId/analytics", workspaceAccess, analyticsRoutes);

export default router;