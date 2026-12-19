import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { env } from "./Config/env.js";
import { notFound, errorHandler } from "./Middlewares/error.middleware.js";
import authRoutes from "./Routes/auth.routes.js";
import workspaceRoutes from "./Routes/workspace.routes.js";
import integrationRoutes from "./Routes/integration.routes.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
morgan.token("safe-url", (req) =>
  req.originalUrl.replace(/(\/integrations\/alerts\/)[^/?]+/, "$1[redacted]")
);
if (env.nodeEnv !== "production") app.use(morgan(":method :safe-url :status :response-time ms"));

// with the other mounts:
app.use("/api/v1/integrations", integrationRoutes);
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

app.get("/health", (req, res) => res.json({ success: true, status: "ok" }));

app.use("/api/v1/auth", authRoutes);  


app.use("/api/v1/workspaces", workspaceRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;