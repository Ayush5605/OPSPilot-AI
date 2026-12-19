import jwt from "jsonwebtoken";
import { User } from "../Models/User.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { env } from "../Config/env.js";

export const authenticate = asyncHandler(async (req, res, next) => {
  let token = req.cookies?.token;

  const header = req.headers.authorization;
  if (!token && header?.startsWith("Bearer ")) token = header.slice(7);

  if (!token) throw new ApiError(401, "Authentication required");

  const decoded = jwt.verify(token, env.jwtSecret); // throws -> error.middleware -> 401
  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) throw new ApiError(401, "User no longer exists or is disabled");

  req.user = user;
  next();
});