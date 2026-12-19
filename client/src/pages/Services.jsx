import { useEffect, useState } from "react";
import { Pencil, Plus, Server, Trash2 } from "lucide-react";
import { serviceApi } from "../services/service.api";
import { workspaceApi } from "../services/workspace.api";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useLiveReload } from "../hooks/useSocket";
import { useToast } from "../hooks/useToast";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, PageHeader, PageLoader, Select,
  ServiceStatusBadge, Textarea, fieldErrors,
} from "../components/common";
import { ENVIRONMENTS, hasRole } from "../utils/constants";
import { titleCase } from "../utils/format";

function ServiceModal({ open, onClose, service, members, onSaved }) {
  const { currentId } = useWorkspace();
  const toast = useToast();
  const editing = Boolean(service);
  const [form, setForm] = useState({ name: "", description: "", environment: "PRODUCTION", teamMembers: [] });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(
      service
        ? { name: service.name, description: service.description || "", environment: service.environment, teamMembers: (service.teamMembers || []).map(String) }
        : { name: "", description: "", environment: "PRODUCTION", teamMembers: [] }
    );
  }, [open, service]);

  const toggle = (id) =>
    setForm((f) => ({ ...f, teamMembers: f.teamMembers.includes(id) ? f.teamMembers.filter((x) => x !== id) : [...f.teamMembers, id] }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { name: form.name.trim(), description: form.description.trim(), environment: form.environment, teamMembers: form.teamMembers };
    try {
      if (editing) await serviceApi.update(currentId, service._id, body);
      else await serviceApi.create(currentId, body);
      toast.success(editing ? "Service updated" : "Service created");
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const errs = fieldErrors(error);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit service" : "Add a service"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="service-form" loading={busy}>{editing ? "Save changes" : "Add service"}</Button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} className="space-y-4" noValidate>
        {error && !error.errors?.length && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
        <Field label="Name" htmlFor="svc-name" error={errs.name} hint="Alerts find their service by this name, so use the same name your monitoring tool sends.">
          <Input id="svc-name" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="payments-service" />
        </Field>
        <Field label="Environment" htmlFor="svc-env">
          <Select id="svc-env" value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
            {ENVIRONMENTS.map((e) => <option key={e} value={e}>{titleCase(e)}</option>)}
          </Select>
        </Field>
        <Field label="Description (optional)" htmlFor="svc-desc" error={errs.description}>
          <Textarea id="svc-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Team</legend>
          <p className="mb-2 text-xs text-slate-500">Team members are notified when a new incident opens on this service. Owners and admins are always notified.</p>
          <div className="scroll-thin max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
            {members.map((m) => (
              <label key={m.userId} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-indigo-600" checked={form.teamMembers.includes(m.userId)} onChange={() => toggle(m.userId)} />
                {m.name} <span className="text-xs capitalize text-slate-400">{m.role.toLowerCase()}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

export default function Services() {
  const { currentId, role } = useWorkspace();
  const toast = useToast();
  const isAdmin = hasRole(role, "ADMIN");
  const [modal, setModal] = useState({ open: false, service: null });
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = useFetch(() => serviceApi.list(currentId), [currentId]);
  const members = useFetch(() => workspaceApi.members(currentId), [currentId]);
  useLiveReload(list.reload, ["service:updated", "incident:new", "incident:resolved"]);

  const remove = async () => {
    setBusy(true);
    try {
      await serviceApi.remove(currentId, removing._id);
      toast.success("Service deleted");
      setRemoving(null);
      list.reload(true);
    } catch (e) {
      toast.error("Could not delete the service", e.message);
    } finally {
      setBusy(false);
    }
  };

  const services = list.data?.services ?? [];

  return (
    <>
      <PageHeader
        title="Services"
        subtitle="What you monitor. Health is worked out from each service's active incidents."
        actions={isAdmin && <Button icon={Plus} onClick={() => setModal({ open: true, service: null })}>Add service</Button>}
      />
      {list.loading && !list.data ? <PageLoader /> : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} /> : services.length === 0 ? (
        <Card><EmptyState icon={Server} title="No services yet" message="Add a service, then point your monitoring tool at it. Alerts are matched to services by name and environment." action={isAdmin && <Button icon={Plus} onClick={() => setModal({ open: true, service: null })}>Add service</Button>} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {services.map((s) => (
            <Card key={s._id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{s.name}</h2>
                  <Badge className="mt-1 capitalize">{s.environment.toLowerCase()}</Badge>
                </div>
                <ServiceStatusBadge value={s.status} />
              </div>
              <p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-600">{s.description || "No description."}</p>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className={s.activeIncidents ? "font-medium text-red-700" : "text-slate-500"}>
                  {s.activeIncidents ? `${s.activeIncidents} active incident${s.activeIncidents === 1 ? "" : "s"}` : "No active incidents"}
                </span>
                {isAdmin && (
                  <span className="flex gap-1">
                    <button onClick={() => setModal({ open: true, service: s })} aria-label={`Edit ${s.name}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => setRemoving(s)} aria-label={`Delete ${s.name}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ServiceModal open={modal.open} service={modal.service} members={members.data?.members ?? []} onClose={() => setModal({ open: false, service: null })} onSaved={() => list.reload(true)} />
      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(null)} title="Delete this service?" message={removing ? `"${removing.name}" will be removed. Services with active incidents cannot be deleted. Resolve those first.` : ""} confirmLabel="Delete service" danger busy={busy} onConfirm={remove} />
    </>
  );
}
