import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, AlertOctagon, BellRing, FlaskConical, Timer, UserX } from "lucide-react";
import { analyticsApi } from "../services/analytics.api";
import { incidentApi } from "../services/incident.api";
import { serviceApi } from "../services/service.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { Button, Card, CardBody, CardHeader, EmptyState, ErrorState, PageHeader, PageLoader, ServiceStatusBadge } from "../components/common";
import IncidentRow from "../components/incidents/IncidentRow";
import SimulateAlertModal from "../components/alerts/SimulateAlertModal";
import { EVENT_LABELS, SERVICE_DOT, SEVERITIES, SEVERITY_COLORS, hasRole } from "../utils/constants";
import { formatMinutes, formatShortDate, localTimezone, timeAgo } from "../utils/format";

const LIVE = ["incident:new", "incident:updated", "incident:resolved", "service:updated", "alert:new"];

function Kpi({ icon: Icon, label, value, sub, tone = "text-slate-500 bg-slate-100" }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}><Icon className="h-[18px] w-[18px]" /></span>
        <p className="text-sm text-slate-600">{label}</p>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { currentId, role } = useWorkspace();
  const tz = localTimezone();
  const [simulate, setSimulate] = useState(false);

  const overview = useFetch(() => analyticsApi.overview(currentId, { days: 30, tz }), [currentId]);
  const active = useFetch(() => incidentApi.list(currentId, { active: "true", limit: 6 }), [currentId]);
  const services = useFetch(() => serviceApi.list(currentId), [currentId]);
  const trend = useFetch(() => analyticsApi.incidents(currentId, { days: 14, tz }), [currentId]);

  const reloadAll = (silent = true) => {
    overview.reload(silent);
    active.reload(silent);
    services.reload(silent);
    trend.reload(silent);
  };
  useLiveReload(reloadAll, LIVE);

  if (overview.loading && !overview.data) return <PageLoader label="Loading dashboard" />;
  if (overview.error && !overview.data) return <ErrorState error={overview.error} onRetry={reloadAll} />;

  const o = overview.data;
  const svc = services.data?.services ?? [];
  const attention = o.services.DOWN + o.services.DEGRADED;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="What is broken right now, and how your team is doing."
        actions={hasRole(role, "ENGINEER") && <Button variant="secondary" icon={FlaskConical} onClick={() => setSimulate(true)}>Simulate alert</Button>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Activity} label="Active incidents" value={o.incidents.active} sub={`${o.incidents.byStatus.OPEN} not yet acknowledged`} tone="text-indigo-600 bg-indigo-50" />
        <Kpi icon={AlertOctagon} label="Critical" value={o.incidents.critical} sub={o.incidents.escalated ? `${o.incidents.escalated} escalated` : "None escalated"} tone={o.incidents.critical ? "text-red-600 bg-red-50" : undefined} />
        <Kpi icon={UserX} label="Unassigned" value={o.incidents.unassigned} sub="Active with no owner" tone={o.incidents.unassigned ? "text-amber-700 bg-amber-50" : undefined} />
        <Kpi icon={Timer} label="Mean time to resolve" value={formatMinutes(o.mttr.mttrMinutes)} sub={`${o.mttr.resolvedCount} resolved in 30 days`} />
        <Kpi icon={BellRing} label="Alerts, last 24 hours" value={o.alertsLast24h} sub={attention ? `${attention} service${attention === 1 ? "" : "s"} need attention` : "All services healthy"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Active incidents" subtitle="Open, acknowledged or being investigated" action={<Link to="/incidents" className="text-sm font-medium text-indigo-600 hover:underline">View all</Link>} />
          {active.data?.incidents?.length ? (
            <div className="divide-y divide-line">{active.data.incidents.map((i) => <IncidentRow key={i._id} incident={i} />)}</div>
          ) : (
            <EmptyState title="No active incidents" message="When an alert arrives it will show up here within a moment." />
          )}
        </Card>

        <Card>
          <CardHeader title="Service health" subtitle="Derived from active incidents" action={<Link to="/services" className="text-sm font-medium text-indigo-600 hover:underline">Manage</Link>} />
          {svc.length === 0 ? (
            <EmptyState title="No services yet" message="Add the services you monitor so alerts have somewhere to land." action={<Link to="/services"><Button size="sm">Add a service</Button></Link>} />
          ) : (
            <ul className="divide-y divide-line">
              {svc.map((s) => (
                <li key={s._id} className="flex items-center gap-3 px-5 py-3">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${SERVICE_DOT[s.status]}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="text-xs capitalize text-slate-500">{s.environment.toLowerCase()}{s.activeIncidents ? ` · ${s.activeIncidents} active` : ""}</p>
                  </div>
                  <ServiceStatusBadge value={s.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Incidents per day" subtitle="Last 14 days, by severity" />
          <CardBody>
            {trend.data ? (
              <div className="h-64" aria-label="Incidents per day, stacked by severity">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend.data.series} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e3e7ee" />
                    <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                    <Tooltip labelFormatter={formatShortDate} cursor={{ fill: "#f1f5f9" }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    {[...SEVERITIES].reverse().map((s) => <Bar key={s} dataKey={s} name={s[0] + s.slice(1).toLowerCase()} stackId="sev" fill={SEVERITY_COLORS[s]} />)}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <PageLoader />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent activity" />
          {o.recentActivity.length === 0 ? (
            <EmptyState title="Nothing yet" message="Incident activity will appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {o.recentActivity.map((e) => (
                <li key={e._id} className="px-5 py-3">
                  <p className="text-sm text-ink">{EVENT_LABELS[e.eventType] || e.eventType}</p>
                  <p className="truncate text-xs text-slate-500">
                    {e.incidentId ? <Link to={`/incidents/${e.incidentId._id}`} className="hover:underline">{e.incidentId.title}</Link> : "Deleted incident"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">{e.actorId?.name || "System"} · {timeAgo(e.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <SimulateAlertModal open={simulate} onClose={() => setSimulate(false)} services={svc} onDone={() => reloadAll(true)} />
    </>
  );
}
