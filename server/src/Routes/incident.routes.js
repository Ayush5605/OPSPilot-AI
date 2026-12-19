import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/incident.validator.js";
import * as c from "../Controllers/incident.controller.js";
import * as taskValidator from "../Validators/task.validators.js";
import * as taskController from "../Controllers/task.controller.js";

const router = Router({ mergeParams: true });

router.get("/", validate(v.listIncidentsSchema), c.list);
router.get("/:incidentId", validate(v.incidentIdSchema), c.getOne);
router.get("/:incidentId/events", validate(v.incidentIdSchema), c.events);

router.patch("/:incidentId", requireRole("ENGINEER"), validate(v.updateIncidentSchema), c.update);
router.post("/:incidentId/acknowledge", requireRole("ENGINEER"), validate(v.noteSchema), c.acknowledge);
router.post("/:incidentId/assign", requireRole("ENGINEER"), validate(v.assignSchema), c.assign);
router.post("/:incidentId/resolve", requireRole("ENGINEER"), validate(v.noteSchema), c.resolve);
router.post("/:incidentId/close", requireRole("ADMIN"), validate(v.noteSchema), c.close);

router.post(
  "/:incidentId/tasks",
  requireRole("ENGINEER"),
  validate(taskValidator.createTaskFromIncidentSchema),
  taskController.createFromIncident
);

export default router;