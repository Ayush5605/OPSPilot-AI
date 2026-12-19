import { Router } from "express";
import { requireRole } from "../Middlewares/role.middleware.js";
import { validate } from "../Middlewares/validate.middleware.js";
import * as v from "../Validators/integrationKey.validator.js";
import * as c from "../Controllers/integrationKey.controller.js";

const router = Router({ mergeParams: true });

router.use(requireRole("ADMIN")); // keys are sensitive: admins and owner only

router.post("/", validate(v.createKeySchema), c.create);
router.get("/", c.list);
router.delete("/:keyId", validate(v.keyIdSchema), c.revoke);

export default router;