import { useState } from "react";
import { Search, Siren } from "lucide-react";
import { incidentApi } from "../services/incident.api";
import { serviceApi } from "../services/service.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useDebounced, useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { Card, EmptyState, ErrorState, Input, PageHeader, PageLoader, Pagination, Select } from "../components/common";
import IncidentRow from "../components/incidents/IncidentRow";
import { INCIDENT_STATUSES, SEVERITIES } from "../utils/constants";
import { titleCase } from "../utils/format";

const LIVE = ["incident:new", "incident:updated", "incident:resolved"];

export default function Incidents() {
  const { currentId } = useWorkspace();
  const [f, setF] = useState({ search: "", status: "", severity: "", serviceId: "", active: "", page: 1 });
  const search = useDebounced(f.search);
  const set = (patch) => setF((p) => ({ ...p, page: 1, ...patch }));

  const services = useFetch(() => serviceApi.list(currentId), [currentId]);
  const list = useFetch(
    () => incidentApi.list(currentId, { search, status: f.status, severity: f.severity, serviceId: f.serviceId, active: f.active, page: f.page, limit: 15 }),
    [currentId, search, f.status, f.severity, f.serviceId, f.active, f.page]
  );
  useLiveReload(list.reload, LIVE);

  const filtered = Boolean(search || f.status || f.severity || f.serviceId || f.active);

  return (
    <>
      <PageHeader title="Incidents" subtitle="Every problem your alerts have grouped together." />
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input aria-label="Search incidents" className="pl-9" placeholder="Search by title" value={f.search} onChange={(e) => set({ search: e.target.value })} />
          </div>
          <Select aria-label="Status" value={f.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All statuses</option>
            {INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select aria-label="Severity" value={f.severity} onChange={(e) => set({ severity: e.target.value })}>
            <option value="">All severities</option>
            {SEVERITIES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select aria-label="Service" value={f.serviceId} onChange={(e) => set({ serviceId: e.target.value })}>
            <option value="">All services</option>
            {(services.data?.services ?? []).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.environment.toLowerCase()})</option>)}
          </Select>
        </div>
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm">
          {[["", "All"], ["true", "Active"], ["false", "Resolved or closed"]].map(([v, label]) => (
            <button key={v} onClick={() => set({ active: v })} className={`rounded-full px-3 py-1 font-medium ${f.active === v ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</button>
          ))}
        </div>

        {list.loading && !list.data ? <PageLoader /> : list.error && !list.data ? (
          <div className="p-5"><ErrorState error={list.error} onRetry={list.reload} /></div>
        ) : list.data.incidents.length === 0 ? (
          <EmptyState icon={Siren} title={filtered ? "No incidents match these filters" : "No incidents yet"} message={filtered ? "Try clearing a filter." : "Incidents appear when alerts arrive from your monitoring tools."} />
        ) : (
          <>
            <div className="divide-y divide-line">{list.data.incidents.map((i) => <IncidentRow key={i._id} incident={i} />)}</div>
            <Pagination pagination={list.data.pagination} onPage={(page) => setF((p) => ({ ...p, page }))} />
          </>
        )}
      </Card>
    </>
  );
}
