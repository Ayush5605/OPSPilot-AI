import { ApiError } from "../utils/ApiErrors.js";
import { ROLE_RANK } from "../utils/constants.js";

// requireRole("ENGINEER") allows ENGINEER, ADMIN and OWNER (minimum-rank check)
export const requireRole = (minRole) => (req, res, next) => {
  const rank = ROLE_RANK[req.membership?.role] || 0;
  if (rank < ROLE_RANK[minRole]) {
    return next(new ApiError(403, `Requires ${minRole} role or higher`));
  }
  next();
};