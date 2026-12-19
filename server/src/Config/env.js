import dotenv from "dotenv";
dotenv.config();

const required = ["MONGODB_URI", "JWT_SECRET"];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing env var: ${key}`);
}

export const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",
  groqApiKey: process.env.GROQ_API_KEY,
  groqModel: process.env.GROQ_MODEL,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  dedupWindowMinutes: Number(process.env.DEDUP_WINDOW_MINUTES) || 60,
    aiAutoAnalyze: process.env.AI_AUTO_ANALYZE !== "false",
  groqTimeoutMs: Number(process.env.GROQ_TIMEOUT_MS) || 25000,
  aiDebugPrompt: process.env.AI_DEBUG_PROMPT === "true",
    escalationEnabled: process.env.ESCALATION_ENABLED !== "false",
  escalationCheckSeconds: Math.max(Number(process.env.ESCALATION_CHECK_SECONDS) || 60, 5),
  escalationMinutes: {
    CRITICAL: Number(process.env.ESCALATION_CRITICAL_MINUTES) || 10,
    HIGH: Number(process.env.ESCALATION_HIGH_MINUTES) || 30,
  },
};