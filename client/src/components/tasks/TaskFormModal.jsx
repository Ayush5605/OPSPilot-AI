import { useEffect, useState } from "react";
import { Button, Field, Input, Modal, Select, Textarea, fieldErrors } from "../common";
import { TASK_PRIORITIES } from "../../utils/constants";
import { titleCase } from "../../utils/format";

const empty = { title: "", description: "", assignedTo: "", priority: "", dueDate: "", incidentId: "" };

// onSubmit receives a clean payload; it should throw on failure so the modal stays open
export default function TaskFormModal({ open, onClose, onSubmit, members = [], incidents, defaultPriority = "" }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ ...empty, priority: defaultPriority });
      setError(null);
    }
  }, [open, defaultPriority]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { title: form.title.trim() };
    if (form.description.trim()) body.description = form.description.trim();
    if (form.assignedTo) body.assignedTo = form.assignedTo;
    if (form.priority) body.priority = form.priority;
    if (form.dueDate) body.dueDate = form.dueDate;
    if (form.incidentId) body.incidentId = form.incidentId;
    try {
      await onSubmit(body);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const errs = fieldErrors(error);
  const assignable = members.filter((m) => m.role !== "VIEWER");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New task"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="task-form" loading={busy}>Create task</Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="space-y-4" noValidate>
        {error && !error.errors?.length && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
        <Field label="Title" htmlFor="task-title" error={errs.title}>
          <Input id="task-title" required autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Increase the database pool size" />
        </Field>
        <Field label="Description (optional)" htmlFor="task-desc" error={errs.description}>
          <Textarea id="task-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assignee" htmlFor="task-assignee" error={errs.assignedTo}>
            <Select id="task-assignee" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
              <option value="">Unassigned</option>
              {assignable.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
            </Select>
          </Field>
          <Field label="Priority" htmlFor="task-priority" hint={form.incidentId || !incidents ? "Defaults from the incident's severity" : undefined}>
            <Select id="task-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="">Default</option>
              {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date (optional)" htmlFor="task-due" error={errs.dueDate}>
            <Input id="task-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          {incidents && (
            <Field label="Linked incident (optional)" htmlFor="task-incident">
              <Select id="task-incident" value={form.incidentId} onChange={(e) => setForm({ ...form, incidentId: e.target.value })}>
                <option value="">None</option>
                {incidents.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}
              </Select>
            </Field>
          )}
        </div>
      </form>
    </Modal>
  );
}
