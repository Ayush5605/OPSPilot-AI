# OpsPilot AI: client

React + Vite + Tailwind CSS v4 front end for the OpsPilot AI incident platform.

## Run it

```bash
npm install
cp .env.example .env     # VITE_API_URL points at the backend, e.g. http://localhost:5000/api/v1
npm run dev              # http://localhost:5173
npm run build            # production bundle in dist/
```

The backend must be running, with `CLIENT_URL=http://localhost:5173` in its `.env` so CORS and the
Socket.IO handshake accept this origin. Sign-in uses the HttpOnly cookie the API sets.

Demo login after `npm run seed` on the server: `alice@opspilot.demo` / `DemoPass123`.

## Structure

```
src/
  services/    axios client + one module per API area (responses are unwrapped to `data`)
  context/     Auth, Workspace (current workspace + role), Socket (room join/leave), Toast
  hooks/       useFetch, useLiveReload / useLiveEvents (socket-driven refetch), useAuth, useWorkspace
  layouts/     AuthLayout, DashboardLayout (sidebar, workspace switcher, notifications)
  components/  common UI kit, plus incident / alert / task pieces
  pages/       Dashboard, Incidents, IncidentDetails, Alerts, Tasks, Services, Analytics, Team, Settings
```

## How live updates work

Socket events are small "something changed" signals. Pages respond by refetching from the REST API
(silently, debounced), and refetch again after a reconnect. The database stays the source of truth,
so a missed event is never a wrong screen.

## Roles in the UI

Buttons are hidden or disabled by role (viewer < engineer < admin < owner), but the server enforces
every rule. Hiding a button is a convenience, not security.

## Deploying (Vercel)

Set `VITE_API_URL` to your backend's public URL ending in `/api/v1`. On the backend, set `CLIENT_URL`
to the Vercel URL and `NODE_ENV=production` so the cookie is sent cross-site (`SameSite=None; Secure`).
Add a rewrite so deep links work: every path should serve `index.html`.
