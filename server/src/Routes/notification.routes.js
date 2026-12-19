import { Router } from "express";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/notification.validators.js";
import * as c from "../Controllers/notification.controller.js";

const router = Router({ mergeParams: true });

// Every member (including VIEWER) manages their own notifications
router.get("/", validate(v.listNotificationsSchema), c.list);
router.patch("/read-all", c.readAll);
router.patch("/:notificationId/read", validate(v.notificationIdSchema), c.read);

export default router;