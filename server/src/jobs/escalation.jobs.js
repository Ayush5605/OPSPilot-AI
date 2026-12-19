import { env } from "../Config/env.js";
import { escalateOverdueIncidents } from "../Services/escalation.services.js";

let timer = null;
let running = false;

export const startEscalationJob = () => {
  if (!env.escalationEnabled || timer) return;

  const tick = async () => {
    if (running) return; // never overlap runs
    running = true;
    try {
      const n = await escalateOverdueIncidents();
      if (n) console.log(`Escalated ${n} incident(s)`);
    } catch (err) {
      console.error("Escalation job failed:", err.message);
    } finally {
      running = false;
    }
  };

  timer = setInterval(tick, env.escalationCheckSeconds * 1000);
  timer.unref(); // does not keep the process alive on shutdown
  tick(); // run once immediately to catch up after a restart or wake-up

  const rules = Object.entries(env.escalationMinutes).map(([s, m]) => `${s}>${m}m`).join(", ");
  console.log(`Escalation job started (every ${env.escalationCheckSeconds}s; ${rules})`);
};

export const stopEscalationJob = () => {
  if (timer) clearInterval(timer);
  timer = null;
};