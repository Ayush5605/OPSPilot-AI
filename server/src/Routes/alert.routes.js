import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/alert.validators.js";
import * as c from "../Controllers/alert.controller.js";

const router = Router({ mergeParams: true });

router.post("/", requireRole("ENGINEER"), validate(v.alertPayloadSchema), c.ingest);
router.post("/simulate", requireRole("ENGINEER"), validate(v.simulateSchema), c.simulate); // must stay above /:alertId
router.get("/", validate(v.listAlertsSchema), c.list);
router.get("/:alertId", validate(v.alertIdSchema), c.getOne);
router.patch("/:alertId", requireRole("ENGINEER"), validate(v.updateAlertSchema), c.update);

export default router;