import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/incident.validators.js";
import * as c from "../Controllers/incident.controller.js";
import * as taskValidator from "../Validators/task.validators.js";
import * as taskController from "../Controllers/task.controller.js";
import rateLimit from "express-rate-limit";

const router = Router({ mergeParams: true });

// Protects the Groq quota: 10 analyses per minute per user
const analyzeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => String(req.user._id),
  message: { success: false, message: "Too many analysis requests, slow down", errors: [] },
});

router.post("/:incidentId/analyze", requireRole("ENGINEER"), analyzeLimiter, validate(v.incidentIdSchema), c.analyze);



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