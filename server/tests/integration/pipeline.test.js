// Integration tests for the OpsPilot API: the real Express app against a real MongoDB, no mocks.
//
// Needs MongoDB at TEST_MONGODB_URI (default mongodb://127.0.0.1:27017/opspilot_test).
// The test database is DROPPED before and after the run, so its name must contain "test".
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";

const TEST_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/opspilot_test";

// Configure the app BEFORE it is imported. These are assigned (not defaulted) so a developer's
// .env file can never point the tests at a real database or the AI provider.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = TEST_URI;
process.env.JWT_SECRET = process.env.JWT_SECRET || "integration-test-secret";
process.env.GROQ_API_KEY = "";
process.env.ESCALATION_ENABLED = "false";

let app;
const s = {}; // state shared between the ordered tests below
const PASSWORD = "Passw0rdOK";
const stamp = Date.now();
const email = (name) => `${name}.${stamp}@test.dev`;

const api = (method, path, token) => {
  const req = request(app)[method](`/api/v1${path}`);
  return token ? req.set("Authorization", `Bearer ${token}`) : req;
};

const webhook = (key, body) => {
  const req = request(app).post("/api/v1/integrations/alerts");
  return (key ? req.set("x-api-key", key) : req).send(body);
};

const alertBody = (over = {}) => ({
  source: "ci",
  service: "payments-service",
  title: "Database connection failure",
  message: "Connection pool exhausted",
  severity: "CRITICAL",
  environment: "PRODUCTION",
  fingerprint: "payments-db-pool-exhausted",
  ...over,
});

const register = async (name) => {
  const res = await api("post", "/auth/register").send({ name: `User ${name}`, email: email(name), password: PASSWORD });
  assert.equal(res.status, 201, res.text);
  return { token: res.body.data.token, id: res.body.data.user._id };
};

const serviceStatus = async () => {
  const res = await api("get", `/workspaces/${s.ws}/services`, s.A.token);
  return res.body.data.services.find((x) => x._id === s.serviceId);
};

before(async () => {
  await mongoose.connect(TEST_URI);
  if (!/test/i.test(mongoose.connection.name)) {
    const name = mongoose.connection.name;
    await mongoose.disconnect();
    throw new Error(`Refusing to run: database "${name}" does not look like a test database`);
  }
  await mongoose.connection.dropDatabase();
  ({ default: app } = await import("../../src/app.js"));
  // Make sure every declared index exists, especially the unique partial index that powers deduplication
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).createIndexes()));
});

after(async () => {
  try {
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
});

describe("health", () => {
  it("responds ok", async () => {
    const res = await request(app).get("/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/nope");
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});

describe("auth", () => {
  it("registers a user and never returns the password hash", async () => {
    const res = await api("post", "/auth/register").send({ name: "User A", email: email("a"), password: PASSWORD });
    assert.equal(res.status, 201);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.passwordHash, undefined);
    s.A = { token: res.body.data.token, id: res.body.data.user._id };
  });

  it("registers the other test users", async () => {
    s.B = await register("b"); // will be an engineer
    s.C = await register("c"); // will be a viewer
    s.D = await register("d"); // outsider
  });

  it("rejects a duplicate email with 409", async () => {
    const res = await api("post", "/auth/register").send({ name: "User A", email: email("a"), password: PASSWORD });
    assert.equal(res.status, 409);
  });

  it("rejects a weak password with 400 and field errors", async () => {
    const res = await api("post", "/auth/register").send({ name: "Weak", email: email("weak"), password: "abc" });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.length > 0);
  });

  it("rejects a wrong password with 401", async () => {
    const res = await api("post", "/auth/login").send({ email: email("a"), password: "WrongPass123" });
    assert.equal(res.status, 401);
  });

  it("logs in with the right password", async () => {
    const res = await api("post", "/auth/login").send({ email: email("a"), password: PASSWORD });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.token);
  });

  it("protects /me", async () => {
    assert.equal((await api("get", "/auth/me")).status, 401);
    const res = await api("get", "/auth/me", s.A.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.passwordHash, undefined);
  });
});

describe("workspaces, roles and tenant isolation", () => {
  it("creates a workspace and makes the creator the owner", async () => {
    const res = await api("post", "/workspaces", s.A.token).send({ name: "Acme Engineering" });
    assert.equal(res.status, 201);
    s.ws = res.body.data.workspace._id;
    const list = await api("get", "/workspaces", s.A.token);
    assert.equal(list.body.data.workspaces.find((w) => w._id === s.ws).role, "OWNER");
  });

  it("adds members with roles, and rejects duplicates and unknown users", async () => {
    const b = await api("post", `/workspaces/${s.ws}/members`, s.A.token).send({ email: email("b"), role: "ENGINEER" });
    const c = await api("post", `/workspaces/${s.ws}/members`, s.A.token).send({ email: email("c"), role: "VIEWER" });
    assert.equal(b.status, 201);
    assert.equal(c.status, 201);
    assert.equal((await api("post", `/workspaces/${s.ws}/members`, s.A.token).send({ email: email("b"), role: "ENGINEER" })).status, 409);
    assert.equal((await api("post", `/workspaces/${s.ws}/members`, s.A.token).send({ email: "nobody@test.dev", role: "ENGINEER" })).status, 404);
  });

  it("blocks a non-member from reading the workspace (403)", async () => {
    assert.equal((await api("get", `/workspaces/${s.ws}`, s.D.token)).status, 403);
  });

  it("returns 400 for a malformed workspace id", async () => {
    assert.equal((await api("get", "/workspaces/not-an-id", s.A.token)).status, 400);
  });

  it("enforces minimum roles", async () => {
    assert.equal((await api("patch", `/workspaces/${s.ws}`, s.C.token).send({ name: "Hacked" })).status, 403); // viewer
    assert.equal((await api("post", `/workspaces/${s.ws}/members`, s.B.token).send({ email: email("d"), role: "VIEWER" })).status, 403); // engineer
  });
});

describe("services and integration keys", () => {
  it("creates a service, and rejects duplicates and under-privileged users", async () => {
    const res = await api("post", `/workspaces/${s.ws}/services`, s.A.token).send({ name: "payments-service", environment: "PRODUCTION" });
    assert.equal(res.status, 201);
    s.serviceId = res.body.data.service._id;
    assert.equal((await api("post", `/workspaces/${s.ws}/services`, s.A.token).send({ name: "payments-service", environment: "PRODUCTION" })).status, 409);
    assert.equal((await api("post", `/workspaces/${s.ws}/services`, s.B.token).send({ name: "other", environment: "PRODUCTION" })).status, 403);
    assert.equal((await api("post", `/workspaces/${s.ws}/services`, s.C.token).send({ name: "other", environment: "PRODUCTION" })).status, 403);
  });

  it("rejects team members who do not belong to the workspace", async () => {
    const res = await api("post", `/workspaces/${s.ws}/services`, s.A.token).send({ name: "auth-service", environment: "PRODUCTION", teamMembers: [s.D.id] });
    assert.equal(res.status, 400);
  });

  it("creates an integration key that is shown once and never listed again", async () => {
    const res = await api("post", `/workspaces/${s.ws}/integration-keys`, s.A.token).send({ name: "CI key" });
    assert.equal(res.status, 201);
    s.key = res.body.data.key.key;
    assert.ok(s.key.startsWith("ops_"));

    const list = await api("get", `/workspaces/${s.ws}/integration-keys`, s.A.token);
    assert.equal(list.status, 200);
    assert.ok(!JSON.stringify(list.body).includes(s.key));
    assert.equal(list.body.data.keys[0].keyHash, undefined);
    assert.equal((await api("post", `/workspaces/${s.ws}/integration-keys`, s.B.token).send({ name: "nope" })).status, 403);
  });
});

describe("alert ingestion and deduplication", () => {
  it("creates an incident from the first alert and marks the service as down", async () => {
    const res = await webhook(s.key, alertBody());
    assert.equal(res.status, 201, res.text);
    assert.equal(res.body.data.isNewIncident, true);
    s.incidentId = res.body.data.incident.id;

    const svc = await serviceStatus();
    assert.equal(svc.status, "DOWN");
    assert.equal(svc.activeIncidents, 1);
  });

  it("groups a repeat alert into the same incident", async () => {
    const res = await webhook(s.key, alertBody());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.isNewIncident, false);
    assert.equal(res.body.data.incident.id, s.incidentId);
    assert.equal(res.body.data.incident.alertCount, 2);
  });

  it("accepts lowercase severity and still groups it", async () => {
    const res = await webhook(s.key, alertBody({ severity: "critical" }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.incident.id, s.incidentId);
    assert.equal(res.body.data.incident.alertCount, 3);
  });

  it("keeps every alert, including duplicates", async () => {
    const res = await api("get", `/workspaces/${s.ws}/alerts?incidentId=${s.incidentId}`, s.A.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.pagination.total, 3);
  });

  it("rejects bad input and bad keys", async () => {
    assert.equal((await webhook(s.key, alertBody({ service: "ghost-service" }))).status, 404);
    assert.equal((await webhook(s.key, alertBody({ severity: "BANANA" }))).status, 400);
    assert.equal((await webhook("ops_wrongkey", alertBody())).status, 401);
    assert.equal((await webhook(null, alertBody())).status, 401);
  });

  it("creates exactly one incident when 20 identical alerts arrive at once", async () => {
    const body = alertBody({ title: "Race test failure", severity: "HIGH", fingerprint: "race-test" });
    const results = await Promise.all(Array.from({ length: 20 }, () => webhook(s.key, body)));

    assert.ok(results.every((r) => r.status === 201), results.map((r) => r.status).join(","));
    assert.equal(results.filter((r) => r.body.data.isNewIncident).length, 1);
    assert.equal(new Set(results.map((r) => r.body.data.incident.id)).size, 1);

    const list = await api("get", `/workspaces/${s.ws}/incidents?search=Race`, s.A.token);
    assert.equal(list.body.data.incidents.length, 1);
    assert.equal(list.body.data.incidents[0].alertCount, 20);
  });
});

describe("incident lifecycle", () => {
  const incidentPath = () => `/workspaces/${s.ws}/incidents/${s.incidentId}`;

  it("lets only engineers acknowledge, and only once", async () => {
    assert.equal((await api("post", `${incidentPath()}/acknowledge`, s.C.token).send({})).status, 403);
    const res = await api("post", `${incidentPath()}/acknowledge`, s.B.token).send({});
    assert.equal(res.status, 200);
    assert.equal(res.body.data.incident.status, "ACKNOWLEDGED");
    assert.equal((await api("post", `${incidentPath()}/acknowledge`, s.B.token).send({})).status, 409);
  });

  it("assigns only engineers and above who belong to the workspace", async () => {
    assert.equal((await api("post", `${incidentPath()}/assign`, s.B.token).send({ userId: s.B.id })).status, 200);
    assert.equal((await api("post", `${incidentPath()}/assign`, s.B.token).send({ userId: s.C.id })).status, 400); // viewer
    assert.equal((await api("post", `${incidentPath()}/assign`, s.B.token).send({ userId: s.D.id })).status, 400); // outsider
  });

  it("creates tasks from an incident with a priority derived from severity", async () => {
    const res = await api("post", `${incidentPath()}/tasks`, s.B.token).send({ title: "Increase the database pool size", assignedTo: s.B.id });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.task.priority, "URGENT"); // CRITICAL incident
    assert.equal((await api("post", `${incidentPath()}/tasks`, s.C.token).send({ title: "Viewer task" })).status, 403);
    assert.equal((await api("post", `${incidentPath()}/tasks`, s.B.token).send({ title: "Bad assignee", assignedTo: s.C.id })).status, 400);
  });

  it("rejects an invalid status transition", async () => {
    assert.equal((await api("patch", incidentPath(), s.B.token).send({ status: "OPEN" })).status, 409);
  });

  it("resolves the incident and recalculates service health", async () => {
    const res = await api("post", `${incidentPath()}/resolve`, s.B.token).send({ note: "Pool size increased" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.incident.status, "RESOLVED");
    assert.ok(res.body.data.incident.resolvedAt);

    // The HIGH race-test incident is still active, so the service is degraded, not down
    assert.equal((await serviceStatus()).status, "DEGRADED");
  });

  it("lets only admins close, and closed incidents are read-only", async () => {
    assert.equal((await api("post", `${incidentPath()}/close`, s.B.token).send({})).status, 403);
    assert.equal((await api("post", `${incidentPath()}/close`, s.A.token).send({})).status, 200);
    assert.equal((await api("post", `${incidentPath()}/close`, s.A.token).send({})).status, 409);
    assert.equal((await api("patch", incidentPath(), s.A.token).send({ title: "Edited after close" })).status, 409);
  });

  it("opens a fresh incident when the same alert arrives after resolution", async () => {
    const res = await webhook(s.key, alertBody());
    assert.equal(res.status, 201);
    assert.equal(res.body.data.isNewIncident, true);
    assert.notEqual(res.body.data.incident.id, s.incidentId);
  });

  it("records the whole story on the timeline", async () => {
    const res = await api("get", `${incidentPath()}/events`, s.A.token);
    assert.equal(res.status, 200);
    const types = res.body.data.events.map((e) => e.eventType);
    for (const expected of [
      "INCIDENT_CREATED", "ALERT_ATTACHED", "INCIDENT_ACKNOWLEDGED", "INCIDENT_ASSIGNED",
      "TASK_CREATED", "INCIDENT_RESOLVED", "INCIDENT_CLOSED",
    ]) {
      assert.ok(types.includes(expected), `timeline is missing ${expected}`);
    }
  });

  it("notifies the workspace owner about new incidents", async () => {
    const res = await api("get", `/workspaces/${s.ws}/notifications`, s.A.token);
    assert.equal(res.status, 200);
    assert.ok(res.body.data.unreadCount >= 1);
    assert.ok(res.body.data.notifications.some((n) => n.type === "INCIDENT_NEW"));
  });
});

describe("tenant isolation across workspaces", () => {
  it("never exposes one workspace's data through another", async () => {
    const created = await api("post", "/workspaces", s.D.token).send({ name: "Outsider Workspace" });
    assert.equal(created.status, 201);
    const wsD = created.body.data.workspace._id;

    // A real incident id from workspace A, requested through D's own workspace
    assert.equal((await api("get", `/workspaces/${wsD}/incidents/${s.incidentId}`, s.D.token)).status, 404);

    // D cannot reach workspace A's resources at all
    for (const path of ["incidents", "alerts", "tasks", "services", "analytics/overview"]) {
      assert.equal((await api("get", `/workspaces/${s.ws}/${path}`, s.D.token)).status, 403, path);
    }
  });
});
