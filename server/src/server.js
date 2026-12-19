import http from "http";
import app from "./app.js";
import { env } from "./Config/env.js";
import { connectDB } from "./Config/db.js";
import { initSocket } from "./Config/socket.js";
import { startEscalationJob } from "./jobs/escalation.jobs.js";

const start = async () => {
  await connectDB();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
    startEscalationJob();
  });
};

start().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});