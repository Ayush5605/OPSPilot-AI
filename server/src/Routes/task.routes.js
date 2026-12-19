import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../validators/task.validators.js";
import * as c from "../controllers/task.controller.js";

const router = Router({ mergeParams: true });

router.post("/", requireRole("ENGINEER"), validate(v.createTaskSchema), c.create);
router.get("/", validate(v.listTasksSchema), c.list);
router.get("/:taskId", validate(v.taskIdSchema), c.getOne);
router.patch("/:taskId", requireRole("ENGINEER"), validate(v.updateTaskSchema), c.update);
router.delete("/:taskId", requireRole("ENGINEER"), validate(v.taskIdSchema), c.remove);

export default router;