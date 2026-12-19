import mongoose from "mongoose";
import { Membership } from "../Models/Membership.model.js";
import { ApiError } from "../utils/ApiErrors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Verifies the authenticated user belongs to :workspaceId.
// Never trust the ID from the client without this check.
export const workspaceAccess = asyncHandler(async (req, res, next) => {
  const { workspaceId } = req.params;

  if (!mongoose.isValidObjectId(workspaceId)) throw new ApiError(400, "Invalid workspace ID");

  const membership = await Membership.findOne({ workspaceId, userId: req.user._id });
  if (!membership) throw new ApiError(403, "You do not have access to this workspace");

  req.workspaceId = membership.workspaceId; // use THIS in queries, not the raw param
  req.membership = membership;
  next();
});