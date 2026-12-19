import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../Middlewares/validate.middleware.js";
import { authenticate } from "../Middlewares/auth.middleware.js";
import { registerSchema, loginSchema } from "../Validators/auth.Validators.js";
import { register, login, me, logout } from "../Controllers/auth.controller.js";

const router = Router();

// Tighter limit to slow down brute-force attempts
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { success: false, message: "Too many attempts, try again later", errors: [] },
});

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.get("/me", authenticate, me);
router.post("/logout", authenticate, logout);

export default router;