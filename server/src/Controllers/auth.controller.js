import jwt from "jsonwebtoken";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/ApiResponse.js";
import { registerUser, loginUser } from "../Services/auth.service.js";
import { env } from "../Config/env.js";

const isProd = env.nodeEnv === "production";

// Frontend (Vercel) and backend (Render) are different sites in production,
// so the cookie must be SameSite=None + Secure there.
const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
});

const setAuthCookie = (res, token) => {
  const { exp } = jwt.decode(token);
  res.cookie("token", token, { ...cookieOptions(), expires: new Date(exp * 1000) });
};

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body);
  setAuthCookie(res, token);
  sendResponse(res, 201, "Registered successfully", { user, token });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);
  setAuthCookie(res, token);
  sendResponse(res, 200, "Logged in successfully", { user, token });
});

export const me = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "Current user", { user: req.user });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie("token", cookieOptions());
  sendResponse(res, 200, "Logged out successfully");
});