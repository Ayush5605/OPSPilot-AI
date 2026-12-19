import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analyticsApi } from "../services/analytics.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { Card, CardBody, CardHeader, EmptyState, ErrorState, PageHeader, PageLoader, Select, ServiceStatusBadge } from "../components/common";
import { SEVERITIES, SEVERITY_COLORS } from "../utils/constants";
import { formatDuration, formatMinutes, formatShortDate, localTimezone, timeAgo, titleCase } from "../utils/format";

const axisTick = { fontSize: 12, fill: "#64748b" };

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Analytics() {
  const { currentId } = useWorkspace();
  const tz = localTimezone();
  const [days, setDays] = useState(30);

  const mttr = useFetch(() => analyticsApi.mttr(currentId, { days, tz }), [currentId, days]);
  const trend = useFetch(() => analyticsApi.incidents(currentId, { days, tz }), [currentId, days]);
  const services = useFetch(() => analyticsApi.services(currentId, { days }), [currentId, days]);

  const reloadAll = (silent = true) => {
    mttr.reload(silent);
    trend.reload(silent);
    services.reload(silent);
  };
  useLiveReload(reloadAll, ["incident:new", "incident:resolved", "incident:updated"]);

  if ((mttr.loading && !mttr.data) || (trend.loading && !trend.data)) return <PageLoader label="Loading analytics" />;
  if (mttr.error && !mttr.data) return <ErrorState error={mttr.error} onRetry={reloadAll} />;

  const m = mttr.data;
  const t = trend.data;
  const o = m.overall;
  const sevData = m.bySeverity.map((s) => ({ name: titleCase(s.severity), minutes: s.mttrMinutes, count: s.resolvedCount, fill: SEVERITY_COLORS[s.severity] }));

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle={`How incidents are trending and how quickly your team resolves them. Days are shown in ${tz}.`}
        actions={
          <Select aria-label="Time range" className="!w-40" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Mean time to resolve" value={formatMinutes(o.mttrMinutes)} sub={o.resolvedCount ? "From creation to resolved" : "No incidents resolved in this range"} />
        <Stat label="Resolved" value={o.resolvedCount} sub={`in the last ${days} days`} />
        <Stat label="Fastest resolution" value={formatDuration(o.fastestMs)} />
        <Stat label="Slowest resolution" value={formatDuration(o.slowestMs)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Incidents created" subtitle={`${t.totals.total} in the last ${days} days`} />
          <CardBody>
            <div className="h-72" aria-label="Incidents created per day by severity">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={t.series} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e3e7ee" />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                  <Tooltip labelFormatter={formatShortDate} cursor={{ fill: "#f1f5f9" }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  {[...SEVERITIES].reverse().map((s) => <Bar key={s} dataKey={s} name={titleCase(s)} stackId="sev" fill={SEVERITY_COLORS[s]} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Resolution time by day" subtitle="Average minutes for incidents resolved that day" />
          <CardBody>
            {o.resolvedCount === 0 ? (
              <EmptyState title="Nothing resolved yet" message="This chart fills in as incidents are resolved." />
            ) : (
              <div className="h-72" aria-label="Average resolution time per day">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={m.daily} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e3e7ee" />
                    <XAxis dataKey="date" tickFormatter={formatShortDate} tick={axisTick} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} unit="m" />
                    <Tooltip labelFormatter={formatShortDate} formatter={(v) => [formatMinutes(v), "Average"]} />
                    <Line type="monotone" dataKey="mttrMinutes" stroke="#4f46e5" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Resolution time by severity" />
          <CardBody>
            <div className="h-60" aria-label="Average resolution time by severity">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sevData} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e3e7ee" />
                  <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} unit="m" />
                  <Tooltip formatter={(v, _n, p) => [v == null ? "No data" : `${formatMinutes(v)} (${p.payload.count} resolved)`, "Average"]} cursor={{ fill: "#f1f5f9" }} />
                  <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
                    {sevData.map((d) => <Cell key={d.name} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Services" subtitle="Current status and incident counts. Status comes from active incidents, not uptime measurements." />
          {!services.data ? <PageLoader /> : services.data.services.length === 0 ? (
            <EmptyState title="No services yet" />
          ) : (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="border-b border-line bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Service</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 text-right font-medium">Active</th>
                    <th className="px-3 py-2.5 text-right font-medium">Incidents</th>
                    <th className="px-3 py-2.5 text-right font-medium">Critical</th>
                    <th className="px-3 py-2.5 text-right font-medium">Avg resolve</th>
                    <th className="px-5 py-2.5 text-right font-medium">Last incident</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {services.data.services.map((s) => (
                    <tr key={s.serviceId}>
                      <td className="px-5 py-3"><p className="font-medium">{s.name}</p><p className="text-xs capitalize text-slate-500">{s.environment.toLowerCase()}</p></td>
                      <td className="px-3 py-3"><ServiceStatusBadge value={s.status} /></td>
                      <td className="px-3 py-3 text-right tabular-nums">{s.activeIncidents}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{s.incidentsInRange}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{s.criticalInRange}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatMinutes(s.avgResolveMinutes)}</td>
                      <td className="px-5 py-3 text-right text-slate-500">{s.lastIncidentAt ? timeAgo(s.lastIncidentAt) : "Never"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
