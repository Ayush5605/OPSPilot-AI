# OpsPilot AI

AI-assisted incident management for engineering teams. Alerts arrive through a webhook or the API, get grouped into incidents, analysed for probable causes, assigned, tracked as tasks, and measured with MTTR and trend analytics, with every screen updating live.

**Stack:** Node.js · Express · MongoDB (Mongoose) · Socket.IO · Zod · Groq API · React 19 · Vite · Tailwind CSS v4

## Architecture

[![Architecture diagram of ayush5605/opspilot-ai](https://gitdiagram.com/ayush5605/opspilot-ai/diagram.png)](https://gitdiagram.com/ayush5605/opspilot-ai?utm_source=readme&utm_medium=picture)

The request path on the server is the same for every workspace route:

```
authenticate → workspaceAccess (membership) → requireRole → validate (Zod) → controller → service → MongoDB
```

Alerts follow a dedicated pipeline:

```
Alert (webhook or API)
  → validate → find service → fingerprint
  → store the alert (always, duplicates included)
  → attach to the active incident, or create one (race-safe)
  → timeline event → service health → notifications → Socket.IO events
  → AI analysis runs in the background for new incidents
```

## Features

- **Multi-tenant workspaces** with four roles: Owner, Admin, Engineer, Viewer. Every document carries a `workspaceId`, and every request verifies membership server-side.
- **Alert ingestion** through an integration-key webhook or the authenticated API, plus a built-in simulator for demos.
- **Deduplication.** Repeat alerts attach to the open incident instead of creating new ones. A partial unique index guarantees one active incident per service and fingerprint, even when many webhooks arrive at the same instant.
- **Incident lifecycle:** Open → Acknowledged → Investigating → Resolved → Closed. Transitions are validated on the server, and every change is written to an audit timeline with its actor.
- **AI root-cause analysis** (Groq). Secrets are redacted and input is bounded before it leaves the server. Output is validated with Zod and presented as hypotheses. The AI never changes stored severity and nothing it suggests is executed.
- **Tasks** linked to incidents, shown on a kanban board with drag and drop.
- **Real-time updates** over Socket.IO, with rooms per workspace and per user.
- **Notifications** in-app and live, with unread counts.
- **Escalation.** CRITICAL (10 min) and HIGH (30 min) incidents that are still unacknowledged are flagged once and the team is notified. Thresholds are configurable.
- **Analytics:** MTTR overall, by severity and by day, incident trends, and per-service incident counts. Service status is derived from active incidents, and no uptime percentage is claimed.

## Project structure

```
Frigga/
├── client/                    React + Vite front end
│   └── src/
│       ├── services/          axios client and one module per API area
│       ├── context/           Auth, Workspace, Socket, Toast
│       ├── hooks/             useFetch, useLiveReload, useSocket, ...
│       ├── layouts/           AuthLayout, DashboardLayout
│       ├── components/        shared UI kit and feature components
│       └── pages/             Dashboard, Incidents, IncidentDetails, Alerts,
│                              Tasks, Services, Analytics, Team, Settings
└── server/                    Express API
    └── src/
        ├── Config/            env, database, Socket.IO
        ├── Models/            Mongoose schemas and indexes
        ├── Routes/            route definitions (mounted under /workspaces/:workspaceId)
        ├── Controllers/       thin HTTP handlers
        ├── Services/          business logic (incidents, alerts, AI, analytics, ...)
        ├── Middlewares/       auth, workspace access, roles, validation, errors
        ├── Validators/        Zod schemas
        ├── jobs/              escalation job
        ├── scripts/           demo seed
        ├── utils/             constants, fingerprinting, redaction, helpers
        ├── app.js
        └── server.js
```

> Folder names are case-sensitive on Linux hosts such as Render. Either keep every import's casing identical to the folder name, or rename the folders to lowercase before deploying.

## Getting started

**Requirements:** Node.js 20 or newer and a MongoDB database (local or Atlas).

### 1. Server

```bash
cd server
npm install
cp .env.example .env        # fill in the values below
npm run seed                # optional: demo workspace, users and history
npm run dev                 # http://localhost:5000
```

Health check: `GET http://localhost:5000/health`

### 2. Client

```bash
cd client
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api/v1
npm run dev                 # http://localhost:5173
```

The server's `CLIENT_URL` must match the client's origin, or CORS and the Socket.IO handshake will be rejected.

## Environment variables

### Server (`server/.env`)

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV` | Port (default 5000) and mode |
| `MONGODB_URI` | MongoDB connection string (required) |
| `JWT_SECRET` | Token signing secret, use a long random value (required) |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1d` |
| `CLIENT_URL` | Allowed CORS and Socket.IO origin |
| `GROQ_API_KEY`, `GROQ_MODEL` | AI analysis. Leave empty to disable it |
| `GROQ_TIMEOUT_MS` | Provider timeout (default 25000) |
| `AI_AUTO_ANALYZE` | Analyse new incidents automatically (default on) |
| `ESCALATION_ENABLED`, `ESCALATION_CHECK_SECONDS` | Escalation job switch and interval |
| `ESCALATION_CRITICAL_MINUTES`, `ESCALATION_HIGH_MINUTES` | Escalation thresholds (defaults 10 and 30) |

### Client (`client/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend base URL ending in `/api/v1` |

## Demo data

`npm run seed` creates the workspace **OpsPilot Demo** with five users, five services, 30 historical incidents and 3 active ones, and prints a webhook key once. It only touches that workspace and its demo users, and it refuses to run when `NODE_ENV=production`. Seeded AI analyses are labelled as sample data.

| User | Role |
|---|---|
| `alice@opspilot.demo` | Owner |
| `bob@opspilot.demo` | Admin |
| `carol@opspilot.demo`, `dev@opspilot.demo` | Engineer |
| `vera@opspilot.demo` | Viewer |

Password for all: `DemoPass123` (override with `SEED_PASSWORD`).

### Demo walkthrough

1. Sign in as Alice and open the dashboard.
2. Send a CRITICAL alert for `payments-service` using **Simulate alert**, or the webhook below.
3. A new incident appears live, the service turns Down, and the team is notified.
4. AI analysis fills in probable causes and suggested next steps.
5. Assign the incident, add a remediation task, and move it to done.
6. Resolve the incident, then open Analytics to see MTTR and trends update.

## Sending alerts

Create an integration key in **Settings** (the full key is shown once, and only its hash is stored), then:

```bash
curl -X POST http://localhost:5000/api/v1/integrations/alerts \
  -H "Content-Type: application/json" \
  -H "x-api-key: ops_YOUR_KEY" \
  -d '{
    "source": "prometheus",
    "service": "payments-service",
    "title": "Database connection failure",
    "message": "Connection pool exhausted",
    "severity": "CRITICAL",
    "environment": "PRODUCTION",
    "fingerprint": "payments-db-pool-exhausted"
  }'
```

The service must already exist in the workspace (matched by name and environment). Send the same alert again and it joins the existing incident instead of opening a new one.

## API overview

Base path `/api/v1`. Workspace routes live under `/workspaces/:workspaceId`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Workspaces | create, list, get, update, delete, plus `/members` (list, add, change role, remove) |
| Services | CRUD at `/services` |
| Integration keys | `/integration-keys` (create, list, revoke) |
| Alerts | `/alerts` (ingest, list, get, update) and `/alerts/simulate` |
| Webhook | `POST /integrations/alerts` with header `x-api-key` |
| Incidents | list, get, update, `acknowledge`, `assign`, `analyze`, `resolve`, `close`, `events`, `tasks` |
| Tasks | CRUD at `/tasks` |
| Notifications | list, `/:id/read`, `/read-all` |
| Analytics | `/analytics/overview`, `/incidents`, `/services`, `/mttr` (query: `days`, `tz`) |

Responses are `{ success, message, data }` on success and `{ success: false, message, errors }` on failure.

### Socket events

`incident:new`, `incident:updated`, `incident:assigned`, `incident:resolved`, `incident:escalated`, `alert:new`, `notification:new`, `service:updated`.

Connect with the session cookie (or a JWT in `auth.token`), then emit `workspace:join` with a workspace ID. Membership is verified before the room is joined. Events are signals only, so clients refetch from the REST API and do so again after a reconnect.

## Security

- Passwords hashed with bcrypt. The JWT lives in an HttpOnly cookie (a Bearer header is also accepted).
- Helmet, CORS limited to `CLIENT_URL`, global and per-route rate limits, and a request size cap.
- Zod validation on every body, query and param.
- Integration keys are stored as SHA-256 hashes, are workspace-scoped and revocable, and are rate limited.
- Alert text is treated as untrusted data in AI prompts, and secrets are redacted best-effort before leaving the server. The redaction is pattern-based, so it is not a guarantee.
- Roles are enforced on the server. Hiding a button in the UI is only a convenience.

## Deployment

- **Client (Vercel):** set `VITE_API_URL` to the backend URL. `client/vercel.json` rewrites all paths to `index.html` so deep links work.
- **Server (Render or similar):** set `NODE_ENV=production`, `CLIENT_URL` to the client's URL, and the other variables above. Cross-site cookies need HTTPS and `SameSite=None; Secure`, which the server sets in production. Add `app.set("trust proxy", 1)` so secure cookies and rate limits see the real client address behind the proxy.
- Free tiers can sleep when idle. The escalation job catches up on its first run after waking, and the manual Run analysis button covers any AI analysis that was missed.

## Known limitations

- Logout clears the cookie but does not revoke the token before it expires.
- Socket.IO rooms live in one process, so it runs as a single instance only.
- Service health comes from active incidents. There are no uptime measurements.
- Removing a member does not yet unassign their open incidents and tasks.
- Email notifications are not implemented.
