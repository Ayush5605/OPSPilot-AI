import { ZodError } from "zod";
import { env } from "../Config/env.js";

export const notFound = (req, res) =>
  res.status(404).json({ success: false, message: "Route not found", errors: [] });

export const errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let errors = err.errors || [];

  if (err instanceof ZodError) {
    status = 400;
    message = "Validation failed";
    errors = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid ID";
  } else if (err.code === 11000) {
    status = 409;
    message = "Duplicate value";
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    status = 401;
    message = "Invalid or expired token";
  } else if (!err.isOperational) {
    if (env.nodeEnv === "production") message = "Internal server error";
    console.error(err);
  }

  res.status(status).json({ success: false, message, errors });
};