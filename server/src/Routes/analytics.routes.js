import { Router } from "express";
import { validate } from "../Middlewares/validate.middleware.js";
import { analyticsQuerySchema } from "../Validators/analytics.validators.js";
import * as c from "../Controllers/analytics.controller.js";

const router = Router({ mergeParams: true });

// Read-only, so every member (including VIEWER) can see analytics
router.get("/overview", validate(analyticsQuerySchema), c.overview);
router.get("/incidents", validate(analyticsQuerySchema), c.incidents);
router.get("/services", validate(analyticsQuerySchema), c.services);
router.get("/mttr", validate(analyticsQuerySchema), c.mttr);

export default router;