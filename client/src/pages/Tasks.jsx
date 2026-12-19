import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { taskApi } from "../services/task.api";
import { incidentApi } from "../services/incident.api";
import { workspaceApi } from "../services/workspace.api";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { useToast } from "../hooks/useToast";
import { Avatar, Button, ConfirmDialog, ErrorState, PageHeader, PageLoader, PriorityBadge } from "../components/common";
import TaskFormModal from "../components/tasks/TaskFormModal";
import { TASK_STATUSES, hasRole } from "../utils/constants";
import { titleCase } from "../utils/format";

const COLUMN_TONE = { TODO: "bg-slate-400", IN_PROGRESS: "bg-indigo-500", DONE: "bg-emerald-500" };

const isOverdue = (t) => t.dueDate && t.status !== "DONE" && new Date(t.dueDate) < new Date();

export default function Tasks() {
  const { user } = useAuth();
  const { currentId, role } = useWorkspace();
  const toast = useToast();
  const canAct = hasRole(role, "ENGINEER");
  const isAdmin = hasRole(role, "ADMIN");

  const [mine, setMine] = useState(false);
  const [modal, setModal] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dropCol, setDropCol] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const tasks = useFetch(() => taskApi.list(currentId, { mine: mine ? "true" : "", limit: 100 }), [currentId, mine]);
  const members = useFetch(() => workspaceApi.members(currentId), [currentId]);
  const incidents = useFetch(() => incidentApi.list(currentId, { active: "true", limit: 50 }), [currentId]);
  useLiveReload(tasks.reload, ["incident:updated"]);

  const list = tasks.data?.tasks ?? [];

  const move = async (task, status) => {
    if (task.status === status) return;
    try {
      await taskApi.update(currentId, task._id, { status });
      tasks.reload(true);
    } catch (e) {
      toast.error("Could not move the task", e.message);
    }
  };

  const create = async (body) => {
    await taskApi.create(currentId, body);
    toast.success("Task created");
    tasks.reload(true);
  };

  const confirmRemove = async () => {
    setBusy(true);
    try {
      await taskApi.remove(currentId, removing._id);
      toast.success("Task deleted");
      setRemoving(null);
      tasks.reload(true);
    } catch (e) {
      toast.error("Could not delete the task", e.message);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (status) => {
    const task = list.find((t) => t._id === dragId);
    setDragId(null);
    setDropCol(null);
    if (task && canAct) move(task, status);
  };

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle="Follow-up work from incidents and anything else your team is tracking."
        actions={
          <>
            <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-inset ring-slate-300 text-sm">
              {[[false, "Everyone"], [true, "Assigned to me"]].map(([v, label]) => (
                <button key={label} onClick={() => setMine(v)} className={`rounded-md px-3 py-1.5 font-medium ${mine === v ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>
              ))}
            </div>
            {canAct && <Button icon={Plus} onClick={() => setModal(true)}>New task</Button>}
          </>
        }
      />

      {tasks.loading && !tasks.data ? <PageLoader /> : tasks.error && !tasks.data ? <ErrorState error={tasks.error} onRetry={tasks.reload} /> : (
        <div className="grid gap-4 lg:grid-cols-3">
          {TASK_STATUSES.map((status) => {
            const col = list.filter((t) => t.status === status);
            return (
              <section
                key={status}
                aria-label={titleCase(status)}
                onDragOver={(e) => { if (canAct) { e.preventDefault(); setDropCol(status); } }}
                onDragLeave={() => setDropCol((c) => (c === status ? null : c))}
                onDrop={() => onDrop(status)}
                className={`rounded-xl border p-3 transition-colors ${dropCol === status ? "border-indigo-400 bg-indigo-50/60" : "border-line bg-slate-100/60"}`}
              >
                <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold text-slate-700">
                  <span className={`h-2 w-2 rounded-full ${COLUMN_TONE[status]}`} />
                  {titleCase(status)}
                  <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">{col.length}</span>
                </h2>
                <ul className="space-y-2.5">
                  {col.map((t) => (
                    <li
                      key={t._id}
                      draggable={canAct}
                      onDragStart={() => setDragId(t._id)}
                      onDragEnd={() => { setDragId(null); setDropCol(null); }}
                      className={`rounded-lg border border-line bg-white p-3 ${canAct ? "cursor-grab active:cursor-grabbing" : ""} ${dragId === t._id ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`min-w-0 break-words text-sm font-medium ${t.status === "DONE" ? "text-slate-400 line-through" : "text-ink"}`}>{t.title}</p>
                        {canAct && (isAdmin || t.createdBy?._id === user._id) && (
                          <button onClick={() => setRemoving(t)} aria-label={`Delete ${t.title}`} className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                        )}
                      </div>
                      {t.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{t.description}</p>}
                      {t.incidentId && <Link to={`/incidents/${t.incidentId._id}`} className="mt-2 block truncate text-xs text-indigo-600 hover:underline">{t.incidentId.title}</Link>}
                      <div className="mt-3 flex items-center gap-2">
                        <PriorityBadge value={t.priority} />
                        {t.dueDate && (
                          <span className={`inline-flex items-center gap-1 text-xs ${isOverdue(t) ? "font-medium text-red-600" : "text-slate-500"}`}>
                            <CalendarClock className="h-3.5 w-3.5" />{isOverdue(t) ? "Overdue " : ""}{new Date(t.dueDate).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                          </span>
                        )}
                        <span className="ml-auto">{t.assignedTo ? <Avatar name={t.assignedTo.name} size="sm" /> : null}</span>
                      </div>
                      {canAct && (
                        <label className="mt-2.5 block">
                          <span className="sr-only">Move {t.title} to</span>
                          <select value={t.status} onChange={(e) => move(t, e.target.value)} className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600">
                            {TASK_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                          </select>
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
                {col.length === 0 && <p className="px-1 py-6 text-center text-sm text-slate-400">{status === "TODO" && canAct ? "Nothing to do. Create a task to get started." : "No tasks here."}</p>}
              </section>
            );
          })}
        </div>
      )}

      <TaskFormModal open={modal} onClose={() => setModal(false)} onSubmit={create} members={members.data?.members ?? []} incidents={incidents.data?.incidents ?? []} />
      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(null)} title="Delete this task?" message={removing ? `"${removing.title}" will be removed permanently.` : ""} confirmLabel="Delete task" danger busy={busy} onConfirm={confirmRemove} />
    </>
  );
}
