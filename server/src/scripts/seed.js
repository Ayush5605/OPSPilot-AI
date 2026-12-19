import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "../Config/env.js";
import { User } from "../Models/User.model.js";
import { Workspace } from "../Models/Workspace.model.js";
import { Membership } from "../Models/Membership.model.js";
import { Service } from "../Models/Service.model.js";
import { Alert } from "../Models/Alert.model.js";
import { Incident } from "../Models/Incident.model.js";
import { IncidentEvent } from "../Models/IncidentEvent.model.js";
import { Task } from "../Models/Task.model.js";
import { Notification } from "../Models/Notification.model.js";
import { buildFingerprint } from "../utils/fingerprint.js";
import { createKey } from "../Services/integrationKey.service.js";
import { deleteWorkspace } from "../Services/workspace.service.js";
import { syncServiceStatus } from "../Services/serviceHealth.service.js";
import { incidentRecipients } from "../Services/notification.service.js";

if (env.nodeEnv === "production" && process.env.ALLOW_SEED !== "true") {
  console.error("Refusing to seed while NODE_ENV=production. Set ALLOW_SEED=true if you really mean it.");
  process.exit(1);
}

const SLUG = "opspilot-demo";
const PASSWORD = process.env.SEED_PASSWORD || "DemoPass123";
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = Date.now();

// Deterministic randomness: the same history shape on every run
const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rng = mulberry32(20261219);
const rand = (a, b) => a + rng() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const oid = () => new mongoose.Types.ObjectId();
const d = (ms) => new Date(ms);

// ---------- Static demo data ----------

const USERS = [
  { key: "alice", name: "Alice Morgan", email: "alice@opspilot.demo", role: "OWNER" },
  { key: "bob", name: "Bob Chen", email: "bob@opspilot.demo", role: "ADMIN" },
  { key: "carol", name: "Carol Diaz", email: "carol@opspilot.demo", role: "ENGINEER" },
  { key: "dev", name: "Dev Patel", email: "dev@opspilot.demo", role: "ENGINEER" },
  { key: "vera", name: "Vera Singh", email: "vera@opspilot.demo", role: "VIEWER" },
];

const SERVICES = [
  { key: "payments", name: "payments-service", environment: "PRODUCTION", description: "Payment processing and checkout", team: ["carol", "dev"] },
  { key: "gateway", name: "api-gateway", environment: "PRODUCTION", description: "Public API entry point", team: ["dev"] },
  { key: "auth", name: "auth-service", environment: "PRODUCTION", description: "Login and sessions", team: ["carol"] },
  { key: "worker", name: "notification-worker", environment: "PRODUCTION", description: "Email and push delivery", team: ["dev"] },
  { key: "paymentsStaging", name: "payments-service", environment: "STAGING", description: "Staging copy of payments", team: ["carol"] },
];

const T = (service, key, title, message, severity, summary, causes, recs) => ({
  service, key, title, message, severity, summary, causes, recs,
});

const HISTORY_TEMPLATES = [
  T("payments", "db-pool", "Payment database connection errors", "Connection pool exhausted, checkout requests timing out", "CRITICAL",
    "Payment requests are failing because the database connection pool appears saturated.",
    ["Connection pool limit reached", "Long-running queries holding connections", "Traffic spike after a deploy"],
    ["Check active connections and pool configuration", "Review slow query logs", "Compare error onset with recent deploys"]),
  T("payments", "provider-webhook", "Payment provider webhook failures", "Webhook endpoint returning 500 for provider callbacks", "HIGH",
    "Provider callbacks are being rejected, so payment confirmations may be delayed.",
    ["Webhook handler throwing on a new payload field", "Signature verification mismatch after key rotation"],
    ["Inspect webhook handler logs for the failing payload", "Verify the signing secret matches the provider dashboard", "Replay failed events once fixed"]),
  T("payments", "latency", "Checkout latency above target", "p95 checkout latency above 2.5s for 10 minutes", "MEDIUM",
    "Checkout is slower than usual without a clear error spike.",
    ["Slow downstream fraud-check call", "Cold caches after a restart"],
    ["Check downstream dependency latency", "Review recent config changes", "Watch whether latency recovers on its own"]),
  T("gateway", "errors-5xx", "Elevated gateway 5xx rate", "5xx responses at 6% of traffic", "HIGH",
    "The gateway is returning more server errors, likely from an unhealthy upstream.",
    ["One upstream service failing health checks", "Bad route configuration after a release"],
    ["Identify which upstream routes the errors", "Check upstream health and recent deploys", "Consider shifting traffic away from the failing instance"]),
  T("gateway", "rate-limit", "Unexpected rate limiting of valid clients", "429 responses for trusted internal clients", "MEDIUM",
    "Legitimate clients are being throttled, which points to a rate limit misconfiguration.",
    ["Limit applied per IP behind a shared proxy", "Quota reset not applied after a config change"],
    ["Review rate limit rules and keys", "Check the client identification header", "Raise the limit temporarily while investigating"]),
  T("auth", "login-failures", "Login failures after deploy", "Login success rate dropped from 99% to 71%", "CRITICAL",
    "Users cannot sign in since the latest deploy, suggesting a regression in the login path.",
    ["Regression in credential validation", "Session store unreachable", "Misconfigured secret after deploy"],
    ["Compare login error logs before and after the deploy", "Verify session store connectivity", "Roll back the release if the regression is confirmed"]),
  T("auth", "session-latency", "Session store latency", "Session lookup p95 above 400ms", "MEDIUM",
    "Session reads are slower than normal and may degrade every authenticated request.",
    ["Session store under memory pressure", "Network latency to the cache"],
    ["Check cache memory and eviction metrics", "Review recent traffic growth", "Verify connection pool settings"]),
  T("worker", "email-backlog", "Email queue backlog", "Queue depth above 5,000 messages", "LOW",
    "Notification emails are delayed because the queue drains slower than it fills.",
    ["Worker concurrency too low for current volume", "Slow email provider responses"],
    ["Check worker throughput and concurrency", "Check provider response times", "Scale workers if the backlog keeps growing"]),
  T("worker", "crash-loop", "Notification worker crash loop", "Worker restarted 9 times in 10 minutes", "HIGH",
    "The worker keeps restarting, so notifications are not being processed.",
    ["Unhandled exception on a malformed message", "Out-of-memory kill"],
    ["Read the last crash stack trace", "Check memory limits and usage", "Quarantine the message that triggers the crash"]),
  T("paymentsStaging", "migration", "Staging migration failure", "Database migration failed on startup", "LOW",
    "A schema migration failed in staging; production is unaffected.",
    ["Migration conflicts with existing data", "Missing permission on the staging database"],
    ["Read the migration error output", "Check for conflicting rows", "Fix and re-run before promoting to production"]),
];

const ACTIVE = {
  auth: T("auth", "token-refresh", "Token refresh failures", "Refresh endpoint returning 401 for valid sessions", "MEDIUM",
    "Valid sessions are being rejected on refresh, forcing some users to sign in again.",
    ["Clock skew between auth instances", "Refresh token store returning stale data"],
    ["Compare server clocks across instances", "Check refresh token store replication lag", "Review the last auth-service release"]),
  gateway: T("gateway", "checkout-timeouts", "Checkout route timeouts", "Upstream timeouts on /checkout above 5%", "HIGH",
    "Requests to the checkout route are timing out at the gateway, pointing at a slow upstream.",
    ["Payments upstream responding slowly", "Gateway timeout set lower than upstream p99"],
    ["Check payments-service latency", "Compare gateway and upstream timeout settings", "Look for a retry storm amplifying load"]),
  queue: T("worker", "queue-depth", "Queue depth above warning threshold", "Queue depth at 2,300 messages and rising", "LOW"),
};

const SOURCES = ["prometheus", "datadog", "grafana", "cloudwatch"];
const RESOLVE_MINUTES = { CRITICAL: [30, 120], HIGH: [45, 180], MEDIUM: [60, 300], LOW: [120, 720] };

// ---------- Helpers ----------

const mkEvent = (workspaceId, incidentId, eventType, t, actorId, description, metadata = {}) => ({
  workspaceId, incidentId, actorId: actorId ?? null, eventType, description, metadata, createdAt: d(t),
});

let seq = 0;
const makeIncident = ({ workspaceId, u }, o) => {
  const {
    tpl, service, createdAt, status, assignee = null, ackBy = null, alertCount,
    resolveAfter = null, closeAfter = null, withAi = true, ackAfter = randInt(2, 15) * MIN,
  } = o;

  const _id = oid();
  seq += 1;
  const isResolved = status === "RESOLVED" || status === "CLOSED";
  const resolvedAt = isResolved ? createdAt + resolveAfter : null;
  const ackAt = status === "OPEN" ? null : createdAt + ackAfter;
  const source = pick(SOURCES);
  const fingerprint = buildFingerprint({
    workspaceId: String(workspaceId),
    serviceId: String(service._id),
    environment: service.environment,
    signature: `seed-${tpl.key}-${seq}`, // never collides with simulator/webhook fingerprints
  });

  // One real alert document per counted alert, so alertCount always matches alertIds
  const span = Math.max(Math.min((resolvedAt ?? NOW) - createdAt, 3 * HOUR), MIN);
  const alertTimes = Array.from({ length: alertCount }, (_, i) => createdAt + Math.floor((i * span) / alertCount));
  const alerts = alertTimes.map((t) => ({
    _id: oid(), workspaceId, serviceId: service._id, source, fingerprint,
    title: tpl.title, message: tpl.message, severity: tpl.severity, environment: service.environment,
    status: "PROCESSED", payload: { seeded: true, service: service.name, title: tpl.title },
    receivedAt: d(t), incidentId: _id, createdAt: d(t),
  }));

  const incident = {
    _id, workspaceId, serviceId: service._id, title: tpl.title, description: tpl.message,
    severity: tpl.severity, status, fingerprint, isActive: !isResolved, alertCount,
    lastAlertAt: d(alertTimes.at(-1)), alertIds: alerts.map((a) => a._id),
    assignedTo: assignee?._id ?? null, createdBy: null,
    aiStatus: withAi ? "COMPLETED" : "NONE", createdAt: d(createdAt),
  };
  if (withAi) {
    incident.aiAnalysis = {
      summary: tpl.summary, probableCauses: tpl.causes, recommendations: tpl.recs,
      confidence: Math.round(rand(0.55, 0.88) * 100) / 100, suggestedSeverity: tpl.severity,
      model: "seed-data", // clearly marked: this was NOT generated by the AI provider
      generatedAt: d(createdAt + 20_000),
    };
  }
  if (ackAt) incident.acknowledgedAt = d(ackAt);
  if (resolvedAt) incident.resolvedAt = d(resolvedAt);

  // Timeline
  const ev = [];
  const add = (...args) => ev.push(mkEvent(workspaceId, _id, ...args));
  add("INCIDENT_CREATED", createdAt, null, `Incident created from alert: ${tpl.title}`, { alertId: alerts[0]._id, source });
  alertTimes.slice(1).forEach((t, i) => add("ALERT_ATTACHED", t, null, `Alert attached (${i + 2} total): ${tpl.title}`));
  if (withAi) add("AI_ANALYSIS_COMPLETED", createdAt + 20_000, null, "AI analysis generated", { model: "seed-data" });
  if (ackAt) {
    add("INCIDENT_ACKNOWLEDGED", ackAt, (ackBy ?? assignee ?? u.carol)._id, "Status changed from OPEN to ACKNOWLEDGED", { from: "OPEN", to: "ACKNOWLEDGED" });
    if (assignee) add("INCIDENT_ASSIGNED", ackAt + MIN, u.bob._id, "Incident assigned", { assignedTo: assignee._id });
  }
  if (status === "INVESTIGATING" || isResolved) {
    add("STATUS_CHANGED", ackAt + 3 * MIN, (assignee ?? u.carol)._id, "Status changed from ACKNOWLEDGED to INVESTIGATING", { from: "ACKNOWLEDGED", to: "INVESTIGATING" });
  }
  if (isResolved) add("INCIDENT_RESOLVED", resolvedAt, (assignee ?? u.carol)._id, "Status changed from INVESTIGATING to RESOLVED", { from: "INVESTIGATING", to: "RESOLVED" });
  if (status === "CLOSED") add("INCIDENT_CLOSED", resolvedAt + closeAfter, u.alice._id, "Status changed from RESOLVED to CLOSED", { from: "RESOLVED", to: "CLOSED" });

  return { incident, alerts, events: ev, resolvedAt };
};

const cleanup = async () => {
  const existing = await Workspace.findOne({ slug: SLUG });
  if (existing) await deleteWorkspace(existing._id); // cascades to everything the workspace owns

  const users = await User.find({ email: { $in: USERS.map((x) => x.email) } }).select("_id");
  const ids = users.map((x) => x._id);
  if (ids.length) {
    await Membership.deleteMany({ userId: { $in: ids } });
    await Notification.deleteMany({ userId: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
  }
};

// ---------- Main ----------

const run = async () => {
  await mongoose.connect(env.mongoUri);
  console.log(`Seeding database "${mongoose.connection.name}"...`);
  await cleanup();

  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const createdUsers = await User.insertMany(USERS.map(({ name, email }) => ({ name, email, passwordHash })));
  const u = {};
  USERS.forEach((spec, i) => (u[spec.key] = createdUsers[i]));

  const workspace = await Workspace.create({
    name: "OpsPilot Demo", slug: SLUG, description: "Sample workspace with demo incidents", ownerId: u.alice._id,
  });
  const workspaceId = workspace._id;
  await Membership.insertMany(
    USERS.map((spec) => ({ workspaceId, userId: u[spec.key]._id, role: spec.role, joinedAt: d(NOW - 45 * DAY) }))
  );

  const createdServices = await Service.insertMany(
    SERVICES.map((s, i) => ({
      workspaceId, name: s.name, description: s.description, environment: s.environment,
      teamMembers: s.team.map((k) => u[k]._id),
      createdAt: d(NOW - 45 * DAY + i * MIN), // payments-service (PRODUCTION) stays the "first" service
    }))
  );
  const svc = {};
  SERVICES.forEach((s, i) => (svc[s.key] = createdServices[i]));

  const ctx = { workspaceId, u };
  const incidents = [];
  const alerts = [];
  const events = [];
  const push = (r) => {
    incidents.push(r.incident);
    alerts.push(...r.alerts);
    events.push(...r.events);
    return r;
  };

  // 30 resolved/closed incidents spread over the last ~4 weeks (feeds MTTR and trend charts)
  const HISTORY = 30;
  const history = [];
  for (let i = 0; i < HISTORY; i++) {
    const tpl = pick(HISTORY_TEMPLATES);
    const daysAgo = 1 + ((HISTORY - 1 - i) / HISTORY) * 28 + rand(0, 0.8);
    const [lo, hi] = RESOLVE_MINUTES[tpl.severity];
    history.push(
      push(
        makeIncident(ctx, {
          tpl,
          service: svc[tpl.service],
          createdAt: NOW - daysAgo * DAY,
          status: daysAgo > 5 && rng() < 0.7 ? "CLOSED" : "RESOLVED",
          assignee: pick([u.carol, u.dev]),
          alertCount: randInt(1, 6),
          resolveAfter: randInt(lo, hi) * MIN,
          closeAfter: randInt(4, 36) * HOUR,
        })
      )
    );
  }

  // 3 active incidents so the dashboard is live from the first load.
  // payments-service is deliberately left HEALTHY: the demo failure happens there.
  const active = [
    push(makeIncident(ctx, { tpl: ACTIVE.auth, service: svc.auth, createdAt: NOW - 95 * MIN, status: "INVESTIGATING", assignee: u.carol, alertCount: 6, ackAfter: 6 * MIN })),
    push(makeIncident(ctx, { tpl: ACTIVE.gateway, service: svc.gateway, createdAt: NOW - 28 * MIN, status: "ACKNOWLEDGED", ackBy: u.dev, alertCount: 4, ackAfter: 5 * MIN })),
    push(makeIncident(ctx, { tpl: ACTIVE.queue, service: svc.worker, createdAt: NOW - 40 * MIN, status: "OPEN", alertCount: 3, withAi: false })),
  ];

  // Tasks (DONE follow-ups on recent notable history, plus open work on active incidents)
  const tasks = [];
  const addTask = ({ incident, title, description, assignedTo, priority, status, createdAt, dueAt, createdBy }) => {
    const _id = oid();
    tasks.push({
      _id, workspaceId, incidentId: incident._id, title, description,
      assignedTo: assignedTo?._id ?? null, priority, status,
      dueDate: dueAt ? d(dueAt) : undefined, createdBy: createdBy._id, createdAt: d(createdAt),
    });
    events.push(mkEvent(workspaceId, incident._id, "TASK_CREATED", createdAt, createdBy._id, `Task created: ${title}`, { taskId: _id, assignedTo: assignedTo?._id ?? null, priority }));
    if (status === "DONE") {
      events.push(mkEvent(workspaceId, incident._id, "TASK_COMPLETED", createdAt + 3 * HOUR, (assignedTo ?? createdBy)._id, `Task completed: ${title}`, { taskId: _id }));
    }
  };

  const doneTitles = ["Add alerting for early warning", "Write short postmortem", "Tune retry and backoff settings", "Add runbook entry"];
  history
    .filter((h) => ["CRITICAL", "HIGH"].includes(h.incident.severity))
    .slice(-4)
    .forEach((h, i) =>
      addTask({
        incident: h.incident, title: doneTitles[i], description: "Follow-up from the incident review",
        assignedTo: h.incident.assignedTo ? { _id: h.incident.assignedTo } : u.carol, priority: "MEDIUM", status: "DONE",
        createdAt: h.resolvedAt + 30 * MIN, dueAt: h.resolvedAt + 3 * DAY, createdBy: i % 2 ? u.alice : u.bob,
      })
    );

  addTask({ incident: active[0].incident, title: "Review token refresh retry logic", description: "Check how the refresh endpoint handles stale tokens", assignedTo: u.carol, priority: "HIGH", status: "IN_PROGRESS", createdAt: NOW - 45 * MIN, dueAt: NOW + DAY, createdBy: u.bob });
  addTask({ incident: active[0].incident, title: "Add alert on refresh failure rate", description: "So we notice this earlier next time", assignedTo: u.carol, priority: "MEDIUM", status: "TODO", createdAt: NOW - 30 * MIN, dueAt: NOW + 3 * DAY, createdBy: u.bob });
  addTask({ incident: active[1].incident, title: "Compare upstream timeout settings", description: "Gateway vs payments-service timeouts", assignedTo: u.dev, priority: "HIGH", status: "TODO", createdAt: NOW - 10 * MIN, dueAt: NOW - DAY, createdBy: u.alice }); // overdue on purpose

  // Notifications: same recipients the live pipeline would choose
  const notifications = [];
  for (const a of active) {
    const service = createdServices.find((s) => String(s._id) === String(a.incident.serviceId));
    const recipients = [...new Set((await incidentRecipients(workspaceId, service)).map(String))];
    recipients.forEach((userId) =>
      notifications.push({
        workspaceId, userId, incidentId: a.incident._id,
        title: `New ${a.incident.severity} incident: ${a.incident.title}`,
        message: `${service.name} (${service.environment})`,
        type: "INCIDENT_NEW", isRead: false, createdAt: a.incident.createdAt,
      })
    );
  }

  await Incident.insertMany(incidents);
  await Alert.insertMany(alerts);
  await IncidentEvent.insertMany(events);
  await Task.insertMany(tasks);
  await Notification.insertMany(notifications);

  for (const s of createdServices) await syncServiceStatus(workspaceId, s._id);

  const key = await createKey(workspaceId, u.alice._id, "Demo Prometheus");

  console.log(`
Seed complete.
  Workspace : ${workspace.name} (${workspaceId})
  Incidents : ${incidents.length} (${active.length} active)   Alerts: ${alerts.length}   Tasks: ${tasks.length}
  Logins    : alice@opspilot.demo (OWNER), bob@ (ADMIN), carol@ and dev@ (ENGINEER), vera@ (VIEWER)
              all @opspilot.demo, password: ${PASSWORD}
  Webhook key (shown once): ${key.key}
  Webhook   : POST http://localhost:${env.port}/api/v1/integrations/alerts   header x-api-key: <key>
`);
};

run()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());