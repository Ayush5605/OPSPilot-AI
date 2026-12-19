import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { integrationApi, workspaceApi } from "../services/workspace.api";
import { API_URL } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import {
  Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, PageHeader, PageLoader,
  RoleBadge, Textarea, fieldErrors,
} from "../components/common";
import CreateWorkspace from "./CreateWorkspace";
import { hasRole } from "../utils/constants";
import { formatDate, timeAgo } from "../utils/format";

const webhookUrl = `${API_URL}/integrations/alerts`;

function CopyButton({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      /* clipboard blocked: the value is still visible to select by hand */
    }
  };
  return (
    <Button variant="secondary" size="sm" icon={done ? Check : Copy} onClick={copy}>{done ? "Copied" : label}</Button>
  );
}

function GeneralCard() {
  const { current, currentId, role, refresh } = useWorkspace();
  const toast = useToast();
  const canEdit = hasRole(role, "ADMIN");
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (current) setForm({ name: current.name, description: current.description || "" });
  }, [current?._id, current?.name, current?.description]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await workspaceApi.update(currentId, { name: form.name.trim(), description: form.description.trim() });
      await refresh();
      toast.success("Workspace updated");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const errs = fieldErrors(error);

  return (
    <Card>
      <CardHeader title="Workspace" subtitle="Your role here" action={<RoleBadge value={role} />} />
      <CardBody>
        <form onSubmit={save} className="max-w-lg space-y-4" noValidate>
          {error && !error.errors?.length && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
          <Field label="Name" htmlFor="gs-name" error={errs.name}>
            <Input id="gs-name" disabled={!canEdit} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Description" htmlFor="gs-desc" error={errs.description}>
            <Textarea id="gs-desc" disabled={!canEdit} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          {canEdit ? <Button type="submit" loading={busy}>Save changes</Button> : <p className="text-sm text-slate-500">Only admins and the owner can edit workspace details.</p>}
        </form>
      </CardBody>
    </Card>
  );
}

function IntegrationKeysCard() {
  const { currentId } = useWorkspace();
  const toast = useToast();
  const keys = useFetch(() => integrationApi.list(currentId), [currentId]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null); // full key, shown once
  const [revoking, setRevoking] = useState(null);

  const list = keys.data?.keys ?? [];

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { key } = await integrationApi.create(currentId, { name: name.trim() });
      setCreated(key);
      setCreating(false);
      setName("");
      keys.reload(true);
    } catch (err) {
      toast.error("Could not create the key", err.message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    try {
      await integrationApi.revoke(currentId, revoking._id);
      toast.success("Key revoked", "Tools using it will be rejected from now on.");
      setRevoking(null);
      keys.reload(true);
    } catch (err) {
      toast.error("Could not revoke the key", err.message);
    } finally {
      setBusy(false);
    }
  };

  const curl = (key) => `curl -X POST ${webhookUrl} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${key}" \\
  -d '{"source":"prometheus","service":"payments-service","title":"Database connection failure","message":"Connection pool exhausted","severity":"CRITICAL","environment":"PRODUCTION","fingerprint":"payments-db-pool-exhausted"}'`;

  return (
    <Card>
      <CardHeader
        title="Integration keys"
        subtitle="Let a monitoring tool send alerts to this workspace."
        action={<Button size="sm" icon={Plus} onClick={() => setCreating(true)}>Create key</Button>}
      />
      <CardBody className="space-y-5">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-700">Webhook endpoint</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-white px-2 py-1 text-xs ring-1 ring-slate-200">POST {webhookUrl}</code>
            <CopyButton text={webhookUrl} />
          </div>
          <p className="mt-2 text-xs text-slate-500">Send the key in an <code>x-api-key</code> header. The service must already exist here, matched by name and environment.</p>
        </div>

        {keys.loading && !keys.data ? <PageLoader /> : keys.error && !keys.data ? <ErrorState error={keys.error} onRetry={keys.reload} /> : list.length === 0 ? (
          <EmptyState icon={KeyRound} title="No keys yet" message="Create a key for each tool that sends alerts, so you can revoke one without affecting the others." />
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {list.map((k) => (
              <li key={k._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <KeyRound className="h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{k.name} {k.revokedAt && <Badge tone="bg-red-50 text-red-700 ring-red-200">Revoked</Badge>}</p>
                  <p className="text-xs text-slate-500">
                    <code>{k.prefix}…</code> · created {formatDate(k.createdAt)} · {k.lastUsedAt ? `last used ${timeAgo(k.lastUsedAt)}` : "never used"}
                  </p>
                </div>
                {!k.revokedAt && <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setRevoking(k)}>Revoke</Button>}
              </li>
            ))}
          </ul>
        )}
      </CardBody>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create an integration key"
        footer={<><Button variant="secondary" onClick={() => setCreating(false)} disabled={busy}>Cancel</Button><Button type="submit" form="key-form" loading={busy}>Create key</Button></>}
      >
        <form id="key-form" onSubmit={create} noValidate>
          <Field label="Name" htmlFor="key-name" hint="The tool this key is for, for example Prometheus or Datadog.">
            <Input id="key-name" required autoFocus minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </form>
      </Modal>

      <Modal open={Boolean(created)} onClose={() => setCreated(null)} title="Copy your key now" size="lg" footer={<Button onClick={() => setCreated(null)}>I have copied it</Button>}>
        {created && (
          <div className="space-y-4">
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">This is the only time the full key is shown. OpsPilot stores a hash, so it cannot be recovered. If you lose it, revoke it and create a new one.</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded bg-slate-100 px-3 py-2 text-sm">{created.key}</code>
              <CopyButton text={created.key} label="Copy key" />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between"><p className="text-sm font-medium text-slate-700">Try it</p><CopyButton text={curl(created.key)} label="Copy command" /></div>
              <pre className="scroll-thin overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">{curl(created.key)}</pre>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(revoking)} onClose={() => setRevoking(null)} title="Revoke this key?" message={revoking ? `Alerts sent with "${revoking.name}" will be rejected immediately. This cannot be undone.` : ""} confirmLabel="Revoke key" danger busy={busy} onConfirm={revoke} />
    </Card>
  );
}

function DangerCard() {
  const { current, currentId, refresh } = useWorkspace();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await workspaceApi.remove(currentId);
      toast.success("Workspace deleted");
      setOpen(false);
      await refresh();
    } catch (err) {
      toast.error("Could not delete the workspace", err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-red-200">
      <CardHeader title="Delete workspace" subtitle="Removes every service, alert, incident, task and key in this workspace. This cannot be undone." action={<Button variant="danger" size="sm" onClick={() => { setTyped(""); setOpen(true); }}>Delete workspace</Button>} />
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="Delete this workspace?" confirmLabel="Delete forever" danger busy={busy || typed !== current?.name} onConfirm={remove}>
        <p className="text-sm text-slate-600">Type <strong>{current?.name}</strong> to confirm.</p>
        <Input aria-label="Workspace name" className="mt-3" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </ConfirmDialog>
    </Card>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const { role } = useWorkspace();
  const isAdmin = hasRole(role, "ADMIN");

  useEffect(() => {
    if (window.location.hash === "#new-workspace") document.getElementById("new-workspace")?.scrollIntoView();
  }, []);

  return (
    <>
      <PageHeader title="Settings" subtitle="Workspace details, integrations and your account." />
      <div className="space-y-6">
        <GeneralCard />
        {isAdmin ? <IntegrationKeysCard /> : (
          <Card><CardBody><p className="text-sm text-slate-500">Integration keys are managed by admins and the workspace owner.</p></CardBody></Card>
        )}
        <Card>
          <CardHeader title="Your account" />
          <CardBody>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{user.name}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{user.email}</dd></div>
            </dl>
          </CardBody>
        </Card>
        <div id="new-workspace">
          <Card>
            <CardHeader title="Create another workspace" subtitle="Keep separate teams or environments apart." />
            <CardBody className="max-w-lg"><CreateWorkspace /></CardBody>
          </Card>
        </div>
        {role === "OWNER" && <DangerCard />}
      </div>
    </>
  );
}
