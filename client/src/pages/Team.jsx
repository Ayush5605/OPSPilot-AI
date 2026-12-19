import { useState } from "react";
import { LogOut, Trash2, UserPlus } from "lucide-react";
import { workspaceApi } from "../services/workspace.api";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import { Avatar, Button, Card, CardBody, CardHeader, ConfirmDialog, ErrorState, Field, Input, PageHeader, PageLoader, RoleBadge, Select, fieldErrors } from "../components/common";
import { ASSIGNABLE_ROLES, hasRole } from "../utils/constants";
import { formatDate, titleCase } from "../utils/format";

export default function Team() {
  const { user } = useAuth();
  const { currentId, role, refresh } = useWorkspace();
  const toast = useToast();
  const isAdmin = hasRole(role, "ADMIN");
  const isOwner = role === "OWNER";

  const list = useFetch(() => workspaceApi.members(currentId), [currentId]);
  const [form, setForm] = useState({ email: "", role: "ENGINEER" });
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const members = list.data?.members ?? [];
  const addable = isOwner ? ASSIGNABLE_ROLES : ASSIGNABLE_ROLES.filter((r) => r !== "ADMIN");

  const add = async (e) => {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      await workspaceApi.addMember(currentId, { email: form.email.trim(), role: form.role });
      toast.success("Member added", `${form.email} can now sign in to this workspace.`);
      setForm({ email: "", role: "ENGINEER" });
      list.reload(true);
    } catch (err) {
      setError(err);
    } finally {
      setAdding(false);
    }
  };

  const changeRole = async (m, next) => {
    try {
      await workspaceApi.updateMember(currentId, m.userId, { role: next });
      toast.success("Role updated", `${m.name} is now ${titleCase(next).toLowerCase()}.`);
      list.reload(true);
    } catch (err) {
      toast.error("Could not change the role", err.message);
      list.reload(true);
    }
  };

  const confirmRemove = async () => {
    const self = removing.userId === user._id;
    setBusy(true);
    try {
      await workspaceApi.removeMember(currentId, removing.userId);
      toast.success(self ? "You left the workspace" : "Member removed");
      setRemoving(null);
      if (self) await refresh();
      else list.reload(true);
    } catch (err) {
      toast.error("Could not remove the member", err.message);
    } finally {
      setBusy(false);
    }
  };

  const errs = fieldErrors(error);
  // Admins cannot touch other admins or the owner; only the owner can
  const canEdit = (m) => m.role !== "OWNER" && (isOwner || (isAdmin && m.role !== "ADMIN"));

  return (
    <>
      <PageHeader title="Team" subtitle="Who can see and act on this workspace's incidents." />

      {isAdmin && (
        <Card className="mb-6">
          <CardHeader title="Add a member" subtitle="They need an OpsPilot account first. Use the email they registered with." />
          <CardBody>
            <form onSubmit={add} className="grid items-start gap-3 sm:grid-cols-[1fr_12rem_auto]" noValidate>
              <Field error={errs.email || (error && !error.errors?.length ? error.message : undefined)}>
                <Input aria-label="Email" type="email" required placeholder="teammate@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Select aria-label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {addable.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
              </Select>
              <Button type="submit" icon={UserPlus} loading={adding}>Add member</Button>
            </form>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title={`Members (${members.length})`} />
        {list.loading && !list.data ? <PageLoader /> : list.error && !list.data ? (
          <div className="p-5"><ErrorState error={list.error} onRetry={list.reload} /></div>
        ) : (
          <ul className="divide-y divide-line">
            {members.map((m) => {
              const self = m.userId === user._id;
              return (
                <li key={m.userId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Avatar name={m.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.name}{self && <span className="ml-1.5 font-normal text-slate-400">(you)</span>}</p>
                    <p className="truncate text-xs text-slate-500">{m.email} · joined {formatDate(m.joinedAt)}</p>
                  </div>
                  {canEdit(m) ? (
                    <Select aria-label={`Role of ${m.name}`} className="!w-36 !py-1.5" value={m.role} onChange={(e) => changeRole(m, e.target.value)}>
                      {(isOwner ? ASSIGNABLE_ROLES : ASSIGNABLE_ROLES.filter((r) => r !== "ADMIN")).map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
                    </Select>
                  ) : (
                    <RoleBadge value={m.role} />
                  )}
                  {self && m.role !== "OWNER" ? (
                    <Button variant="ghost" size="sm" icon={LogOut} onClick={() => setRemoving(m)}>Leave</Button>
                  ) : canEdit(m) ? (
                    <button onClick={() => setRemoving(m)} aria-label={`Remove ${m.name}`} className="rounded p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  ) : (
                    <span className="w-8" />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        danger
        busy={busy}
        onConfirm={confirmRemove}
        title={removing?.userId === user._id ? "Leave this workspace?" : "Remove this member?"}
        message={removing ? (removing.userId === user._id ? "You will lose access until someone adds you again." : `${removing.name} will lose access to this workspace.`) : ""}
        confirmLabel={removing?.userId === user._id ? "Leave workspace" : "Remove member"}
      />
    </>
  );
}
