import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "./env.js";
import { User } from "../Models/User.model.js";
import { Membership } from "../Models/Membership.model.js";
import { setIO } from "../Services/realtime.service.js";

// Minimal cookie header parser (avoids the 'cookie' package's ESM/CJS export issues)
const getCookie = (header = "", name) => {
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
};

const MAX_WORKSPACE_ROOMS = 20;

const extractToken = (socket) => {
  const { auth, headers } = socket.handshake;
  if (auth?.token) return auth.token;
  if (headers.authorization?.startsWith("Bearer ")) return headers.authorization.slice(7);
  if (headers.cookie) return getCookie(headers.cookie, "token");
  return null;
};

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: env.clientUrl, credentials: true },
    maxHttpBufferSize: 1e5, // 100KB, we only ever receive tiny messages
  });

  // ---- Authenticate every connection ----
  io.use(async (socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) return next(new Error("Authentication required"));

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub).select("_id name isActive");
      if (!user || !user.isActive) return next(new Error("Authentication required"));

      socket.data.userId = String(user._id);
      socket.data.tokenExp = decoded.exp;
      next();
    } catch {
      next(new Error("Authentication required")); // same message for every failure
    }
  });

  io.on("connection", (socket) => {
    const { userId, tokenExp } = socket.data;
    socket.join(`user:${userId}`);

    // Drop the socket when its JWT expires (setTimeout caps at ~24.8 days)
    const msLeft = Math.min(tokenExp * 1000 - Date.now(), 2 ** 31 - 1);
    const expiryTimer = setTimeout(() => socket.disconnect(true), Math.max(msLeft, 0));
    socket.on("disconnect", () => clearTimeout(expiryTimer));

    // ---- Join a workspace room: membership verified server-side ----
    socket.on("workspace:join", async (workspaceId, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        if (typeof workspaceId !== "string" || !mongoose.isValidObjectId(workspaceId)) {
          return reply({ ok: false, message: "Invalid workspace ID" });
        }
        const joined = [...socket.rooms].filter((r) => r.startsWith("workspace:")).length;
        if (joined >= MAX_WORKSPACE_ROOMS) return reply({ ok: false, message: "Too many workspaces joined" });

        const membership = await Membership.findOne({ workspaceId, userId }).select("role").lean();
        if (!membership) return reply({ ok: false, message: "You do not have access to this workspace" });

        await socket.join(`workspace:${workspaceId}`);
        reply({ ok: true, role: membership.role });
      } catch (err) {
        console.error("workspace:join failed:", err.message);
        reply({ ok: false, message: "Could not join workspace" });
      }
    });

    socket.on("workspace:leave", (workspaceId) => {
      if (typeof workspaceId === "string") socket.leave(`workspace:${workspaceId}`);
    });
  });

  setIO(io);
  return io;
};