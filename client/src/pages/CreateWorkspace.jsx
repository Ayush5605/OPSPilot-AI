import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2 } from "lucide-react";
import { useWorkspace } from "../hooks/useWorkspace";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { Button, Field, Input, Textarea, fieldErrors } from "../components/common";

// Shown full-screen for first-time users, and as a form inside Settings for extra workspaces
export default function CreateWorkspace({ first = false, onDone }) {
  const { create } = useWorkspace();
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await create({ name: form.name, description: form.description || undefined });
      toast.success("Workspace created");
      setForm({ name: "", description: "" });
      onDone?.();
      if (!first) navigate("/dashboard");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const errs = fieldErrors(error);

  const formEl = (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && !error.errors?.length && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
      <Field label="Workspace name" htmlFor="ws-name" error={errs.name}>
        <Input id="ws-name" required placeholder="Acme Engineering" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field label="Description (optional)" htmlFor="ws-desc" error={errs.description}>
        <Textarea id="ws-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <Button type="submit" loading={busy}>Create workspace</Button>
    </form>
  );

  if (!first) return formEl;

  return (
    <div className="flex min-h-full items-center justify-center bg-canvas px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Building2 className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Create your first workspace</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">A workspace holds your team's services, alerts and incidents. You can invite teammates afterwards.</p>
        {formEl}
        <button onClick={logout} className="mt-6 text-sm text-slate-500 hover:text-slate-700">Sign out</button>
      </div>
    </div>
  );
}
