import { useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, FlaskConical } from "lucide-react";
import { alertApi } from "../services/alert.api";
import { serviceApi } from "../services/service.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { useToast } from "../hooks/useToast";
import { Badge, Button, Card, EmptyState, ErrorState, JsonBlock, Modal, PageHeader, PageLoader, Pagination, Select, SeverityBadge } from "../components/common";
import SimulateAlertModal from "../components/alerts/SimulateAlertModal";
import { ALERT_STATUSES, SEVERITIES, hasRole } from "../utils/constants";
import { formatDate, timeAgo, titleCase } from "../utils/format";

function AlertDetailModal({ alertId, onClose }) {
  const { currentId } = useWorkspace();
  const { data, loading, error } = useFetch(() => alertApi.get(currentId, alertId), [alertId], { enabled: Boolean(alertId) });
  const a = data?.alert;
  return (
    <Modal open={Boolean(alertId)} onClose={onClose} title="Alert details" size="lg">
      {loading ? <PageLoader /> : error ? <ErrorState error={error} /> : a && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge value={a.severity} />
            <Badge>{titleCase(a.status)}</Badge>
            <span className="text-xs text-slate-500">{formatDate(a.receivedAt)} · from {a.source}</span>
          </div>
          <div>
            <p className="font-medium">{a.title}</p>
            {a.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{a.message}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">Service</dt><dd className="font-medium">{a.serviceId?.name} <span className="font-normal capitalize text-slate-500">({a.environment.toLowerCase()})</span></dd></div>
            <div><dt className="text-slate-500">Incident</dt><dd className="font-medium">{a.incidentId ? <Link className="text-indigo-600 hover:underline" to={`/incidents/${a.incidentId._id}`}>{a.incidentId.title}</Link> : "None"}</dd></div>
          </dl>
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Original payload</p>
            <JsonBlock value={a.payload} />
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Alerts() {
  const { currentId, role } = useWorkspace();
  const toast = useToast();
  const [f, setF] = useState({ severity: "", status: "", serviceId: "", page: 1 });
  const [detail, setDetail] = useState(null);
  const [simulate, setSimulate] = useState(false);
  const set = (patch) => setF((p) => ({ ...p, page: 1, ...patch }));

  const services = useFetch(() => serviceApi.list(currentId), [currentId]);
  const list = useFetch(
    () => alertApi.list(currentId, { severity: f.severity, status: f.status, serviceId: f.serviceId, page: f.page, limit: 20 }),
    [currentId, f.severity, f.status, f.serviceId, f.page]
  );
  useLiveReload(list.reload, ["alert:new"]);

  const setStatus = async (alert, status) => {
    try {
      await alertApi.update(currentId, alert._id, { status });
      toast.success("Alert updated");
      list.reload(true);
    } catch (e) {
      toast.error("Could not update the alert", e.message);
    }
  };

  const canAct = hasRole(role, "ENGINEER");
  const filtered = Boolean(f.severity || f.status || f.serviceId);

  return (
    <>
      <PageHeader
        title="Alerts"
        subtitle="Every alert received, including repeats that were grouped into an existing incident."
        actions={canAct && <Button variant="secondary" icon={FlaskConical} onClick={() => setSimulate(true)}>Simulate alert</Button>}
      />
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <Select aria-label="Severity" value={f.severity} onChange={(e) => set({ severity: e.target.value })}>
            <option value="">All severities</option>
            {SEVERITIES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select aria-label="Status" value={f.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All statuses</option>
            {ALERT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select aria-label="Service" value={f.serviceId} onChange={(e) => set({ serviceId: e.target.value })}>
            <option value="">All services</option>
            {(services.data?.services ?? []).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.environment.toLowerCase()})</option>)}
          </Select>
        </div>

        {list.loading && !list.data ? <PageLoader /> : list.error && !list.data ? (
          <div className="p-5"><ErrorState error={list.error} onRetry={list.reload} /></div>
        ) : list.data.alerts.length === 0 ? (
          <EmptyState icon={BellRing} title={filtered ? "No alerts match these filters" : "No alerts yet"} message={filtered ? "Try clearing a filter." : "Send one from your monitoring tool, or use Simulate alert to try the pipeline."} />
        ) : (
          <>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="border-b border-line bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Alert</th>
                    <th className="px-3 py-2.5 font-medium">Severity</th>
                    <th className="px-3 py-2.5 font-medium">Service</th>
                    <th className="px-3 py-2.5 font-medium">Source</th>
                    <th className="px-3 py-2.5 font-medium">Received</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.data.alerts.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50">
                      <td className="max-w-xs px-5 py-3">
                        <button onClick={() => setDetail(a._id)} className="block max-w-full truncate text-left font-medium text-ink hover:text-indigo-600">{a.title}</button>
                        {a.incidentId && <Link to={`/incidents/${a.incidentId._id}`} className="block truncate text-xs text-slate-500 hover:underline">{a.incidentId.title}</Link>}
                      </td>
                      <td className="px-3 py-3"><SeverityBadge value={a.severity} /></td>
                      <td className="px-3 py-3 text-slate-600">{a.serviceId?.name}</td>
                      <td className="px-3 py-3 text-slate-600">{a.source}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-500">{timeAgo(a.receivedAt)}</td>
                      <td className="px-3 py-3">
                        {canAct ? (
                          <Select aria-label={`Status of ${a.title}`} className="!w-36 !py-1.5" value={a.status} onChange={(e) => setStatus(a, e.target.value)}>
                            {ALERT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                          </Select>
                        ) : titleCase(a.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={list.data.pagination} onPage={(page) => setF((p) => ({ ...p, page }))} />
          </>
        )}
      </Card>

      <AlertDetailModal alertId={detail} onClose={() => setDetail(null)} />
      <SimulateAlertModal open={simulate} onClose={() => setSimulate(false)} services={services.data?.services ?? []} onDone={() => list.reload(true)} />
    </>
  );
}
