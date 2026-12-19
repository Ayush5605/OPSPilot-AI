import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Flame, Lock, Plus, RotateCcw, Search as SearchIcon } from "lucide-react";
import { incidentApi } from "../services/incident.api";
import { taskApi } from "../services/task.api";
import { workspaceApi } from "../services/workspace.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { useToast } from "../hooks/useToast";
import {
  Avatar, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, ErrorState, PageLoader, PriorityBadge,
  SeverityBadge, Select, StatusBadge, Textarea,
} from "../components/common";
import AiAnalysisCard from "../components/incidents/AiAnalysisCard";
import Timeline from "../components/incidents/Timeline";
import TaskFormModal from "../components/tasks/TaskFormModal";
import { TASK_STATUSES, hasRole } from "../utils/constants";
import { formatDate, timeAgo, titleCase } from "../utils/format";

const LIVE = ["incident:updated", "incident:assigned", "incident:resolved", "incident:escalated", "alert:new"];

function Detail({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

export default function IncidentDetails() {
  const { incidentId } = useParams();
  const { currentId, role } = useWorkspace();
  const toast = useToast();
  const navigate = useNavigate();
  const canAct = hasRole(role, "ENGINEER");
  const isAdmin = hasRole(role, "ADMIN");

  const inc = useFetch(() => incidentApi.get(currentId, incidentId), [currentId, incidentId]);
  const events = useFetch(() => incidentApi.events(currentId, incidentId), [currentId, incidentId]);
  const tasks = useFetch(() => taskApi.list(currentId, { incidentId, limit: 50 }), [currentId, incidentId]);
  const members = useFetch(() => workspaceApi.members(currentId), [currentId]);

  const [busy, setBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [noteModal, setNoteModal] = useState(null); // "resolve" | "close"
  const [note, setNote] = useState("");
  const [taskModal, setTaskModal] = useState(false);

  const reloadAll = (silent = true) => {
    inc.reload(silent);
    events.reload(silent);
    tasks.reload(silent);
  };
  useLiveReload(reloadAll, LIVE, (p) => p?.id === incidentId || p?.incidentId === incidentId);

  if (inc.loading && !inc.data) return <PageLoader label="Loading incident" />;
  if (inc.error && !inc.data) {
    return (
      <>
        <Link to="/incidents" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Incidents</Link>
        <ErrorState error={inc.error} onRetry={inc.reload} title={inc.error.status === 404 ? "Incident not found" : "Could not load this incident"} />
      </>
    );
  }

  const incident = inc.data.incident;
  const alerts = incident.alerts ?? [];
  const memberList = members.data?.members ?? [];
  const assignable = memberList.filter((m) => m.role !== "VIEWER");
  const status = incident.status;

  const run = async (fn, okMessage) => {
    setBusy(true);
    try {
      await fn();
      if (okMessage) toast.success(okMessage);
      reloadAll(true);
      return true;
    } catch (e) {
      toast.error("That did not work", e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const acknowledge = () => run(() => incidentApi.acknowledge(currentId, incidentId), "Incident acknowledged");
  const investigate = () => run(() => incidentApi.update(currentId, incidentId, { status: "INVESTIGATING" }), "Marked as investigating");
  const reopen = () => run(() => incidentApi.update(currentId, incidentId, { status: "INVESTIGATING" }), "Incident reopened");

  const submitNote = async () => {
    const kind = noteModal;
    const fn = kind === "resolve" ? incidentApi.resolve : incidentApi.close;
    const ok = await run(() => fn(currentId, incidentId, note.trim() || undefined), kind === "resolve" ? "Incident resolved" : "Incident closed");
    if (ok) {
      setNoteModal(null);
      setNote("");
    }
  };

  const assign = (userId) => run(() => incidentApi.assign(currentId, incidentId, userId || null), userId ? "Incident assigned" : "Incident unassigned");

  const analyze = async () => {
    setAnalyzing(true);
    try {
      await incidentApi.analyze(currentId, incidentId);
      toast.success("Analysis complete");
    } catch (e) {
      toast.error("Analysis failed", e.message);
    } finally {
      setAnalyzing(false);
      reloadAll(true);
    }
  };

  const createTask = async (body) => {
    await incidentApi.createTask(currentId, incidentId, body);
    toast.success("Task created");
    reloadAll(true);
  };

  const setTaskStatus = (task, next) =>
    run(() => taskApi.update(currentId, task._id, { status: next }), null);

  const taskList = tasks.data?.tasks ?? [];

  return (
    <>
      <Link to="/incidents" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Incidents</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SeverityBadge value={incident.severity} />
            <StatusBadge value={status} />
            {incident.escalatedAt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 ring-1 ring-inset ring-orange-200" title={formatDate(incident.escalatedAt)}>
                <Flame className="h-3 w-3" /> Escalated
              </span>
            )}
          </div>
          <h1 className="break-words text-2xl font-semibold tracking-tight">{incident.title}</h1>
          {incident.description && <p className="mt-1.5 max-w-3xl break-words text-sm text-slate-600">{incident.description}</p>}
        </div>

        {canAct && status !== "CLOSED" && (
          <div className="flex flex-wrap gap-2">
            {status === "OPEN" && <Button variant="secondary" icon={CheckCircle2} onClick={acknowledge} loading={busy}>Acknowledge</Button>}
            {(status === "OPEN" || status === "ACKNOWLEDGED") && <Button variant="secondary" icon={SearchIcon} onClick={investigate} disabled={busy}>Start investigating</Button>}
            {["OPEN", "ACKNOWLEDGED", "INVESTIGATING"].includes(status) && <Button icon={CheckCircle2} onClick={() => setNoteModal("resolve")} disabled={busy}>Resolve</Button>}
            {status === "RESOLVED" && <Button variant="secondary" icon={RotateCcw} onClick={reopen} disabled={busy}>Reopen</Button>}
            {status === "RESOLVED" && isAdmin && <Button icon={Lock} onClick={() => setNoteModal("close")} disabled={busy}>Close incident</Button>}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AiAnalysisCard incident={incident} canRun={canAct} running={analyzing} onRun={analyze} />

          <Card>
            <CardHeader
              title="Tasks"
              subtitle="Follow-up work for this incident"
              action={canAct && <Button size="sm" variant="secondary" icon={Plus} onClick={() => setTaskModal(true)}>Add task</Button>}
            />
            {taskList.length === 0 ? (
              <EmptyState title="No tasks yet" message={canAct ? "Break the response into tasks so nothing gets dropped." : undefined} />
            ) : (
              <ul className="divide-y divide-line">
                {taskList.map((t) => (
                  <li key={t._id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${t.status === "DONE" ? "text-slate-400 line-through" : "text-ink"}`}>{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.assignedTo?.name || "Unassigned"}{t.dueDate ? ` · due ${new Date(t.dueDate).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                    <PriorityBadge value={t.priority} />
                    {canAct ? (
                      <Select aria-label={`Status of ${t.title}`} className="!w-36 !py-1.5" value={t.status} onChange={(e) => setTaskStatus(t, e.target.value)} disabled={busy}>
                        {TASK_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                      </Select>
                    ) : (
                      <span className="text-xs text-slate-500">{titleCase(t.status)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Alerts" subtitle={`${incident.alertCount} grouped into this incident${alerts.length < incident.alertCount ? `, showing the latest ${alerts.length}` : ""}`} />
            {alerts.length === 0 ? (
              <EmptyState title="No alerts" />
            ) : (
              <ul className="divide-y divide-line">
                {alerts.map((a) => (
                  <li key={a._id} className="flex items-start gap-3 px-5 py-3">
                    <SeverityBadge value={a.severity} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">{a.title}</p>
                      {a.message && <p className="truncate text-xs text-slate-500">{a.message}</p>}
                    </div>
                    <p className="shrink-0 text-right text-xs text-slate-400">{a.source}<br />{timeAgo(a.receivedAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody className="!py-2">
              <dl className="divide-y divide-line">
                <Detail label="Service">{incident.serviceId?.name} <span className="font-normal capitalize text-slate-500">({incident.serviceId?.environment?.toLowerCase()})</span></Detail>
                <Detail label="Assignee">
                  {canAct && incident.isActive ? (
                    <Select aria-label="Assignee" className="!w-44 !py-1.5" value={incident.assignedTo?._id || ""} onChange={(e) => assign(e.target.value)} disabled={busy}>
                      <option value="">Unassigned</option>
                      {assignable.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
                    </Select>
                  ) : incident.assignedTo ? (
                    <span className="inline-flex items-center gap-2"><Avatar name={incident.assignedTo.name} size="sm" />{incident.assignedTo.name}</span>
                  ) : (
                    <span className="font-normal text-slate-500">Unassigned</span>
                  )}
                </Detail>
                <Detail label="Created">{formatDate(incident.createdAt)}</Detail>
                <Detail label="Last alert">{timeAgo(incident.lastAlertAt)}</Detail>
                <Detail label="Acknowledged">{incident.acknowledgedAt ? formatDate(incident.acknowledgedAt) : <span className="font-normal text-slate-500">Not yet</span>}</Detail>
                {incident.resolvedAt && <Detail label="Resolved">{formatDate(incident.resolvedAt)}</Detail>}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            {events.loading && !events.data ? <PageLoader /> : <Timeline events={events.data?.events} />}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(noteModal)}
        onClose={() => { setNoteModal(null); setNote(""); }}
        title={noteModal === "close" ? "Close this incident?" : "Resolve this incident?"}
        message={noteModal === "close" ? "Closed incidents are read-only." : "The service health will update, and a new alert with the same signature will open a fresh incident."}
        confirmLabel={noteModal === "close" ? "Close incident" : "Resolve incident"}
        busy={busy}
        onConfirm={submitNote}
      >
        <div className="mt-4">
          <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-slate-700">Note (optional)</label>
          <Textarea id="note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="What fixed it?" />
        </div>
      </ConfirmDialog>

      <TaskFormModal open={taskModal} onClose={() => setTaskModal(false)} onSubmit={createTask} members={memberList} />
    </>
  );
}
