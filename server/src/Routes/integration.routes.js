import { Router } from "express";
import rateLimit from "express-rate-limit";
import { integrationAuth } from "../Middlewares/integration.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import { alertPayloadSchema } from "../Validators/alert.validators.js";
import { ingest } from "../Controllers/alert.controller.js";

const router = Router();

// Per-key limit (random invalid keys are still caught by the global per-IP limiter)
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: (req) => String(req.headers["x-api-key"] || req.params.integrationKey || "anon"),
  message: { success: false, message: "Rate limit exceeded", errors: [] },
});

router.post("/alerts", limiter, integrationAuth, validate(alertPayloadSchema), ingest);
router.post("/alerts/:integrationKey", limiter, integrationAuth, validate(alertPayloadSchema), ingest);

export default router;