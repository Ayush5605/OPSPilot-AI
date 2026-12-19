import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/service.validator.js";
import * as c from "../Controllers/service.controller.js";
import taskRoutes from "./task.routes.js";
import notificationRoutes from "./notification.routes.js";

const router = Router({ mergeParams: true });

router.post("/", requireRole("ADMIN"), validate(v.createServiceSchema), c.create);
router.get("/", validate(v.listServicesSchema), c.list);
router.get("/:serviceId", validate(v.serviceIdSchema), c.getOne);
router.patch("/:serviceId", requireRole("ADMIN"), validate(v.updateServiceSchema), c.update);
router.delete("/:serviceId", requireRole("ADMIN"), validate(v.serviceIdSchema), c.remove);
router.use("/:workspaceId/tasks", workspaceAccess, taskRoutes);
router.use("/:workspaceId/notifications", workspaceAccess, notificationRoutes);

export default router;