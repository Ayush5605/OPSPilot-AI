import { Outlet } from "react-router-dom";
import { Satellite } from "lucide-react";

export default function AuthLayout() {
  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden flex-col justify-between bg-slate-900 p-12 text-slate-100 lg:flex">
        <div className="flex items-center gap-2.5 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500"><Satellite className="h-5 w-5" /></span>
          OpsPilot AI
        </div>
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Alerts in. Cause identified. Incident closed.</h2>
          <p className="mt-4 leading-relaxed text-slate-300">
            OpsPilot groups noisy alerts into a single incident, suggests probable causes, and keeps your team on the same page until it is resolved.
          </p>
          <dl className="mt-10 space-y-5 text-sm">
            <div className="border-l-2 border-indigo-400 pl-4">
              <dt className="font-medium text-white">One incident per problem</dt>
              <dd className="mt-0.5 text-slate-400">Repeat alerts attach to the open incident instead of paging you again.</dd>
            </div>
            <div className="border-l-2 border-indigo-400 pl-4">
              <dt className="font-medium text-white">A timeline you can trust</dt>
              <dd className="mt-0.5 text-slate-400">Every status change, assignment and task is recorded with who did it.</dd>
            </div>
          </dl>
        </div>
        <p className="text-xs text-slate-500">AI suggestions are hypotheses for engineers to verify, never automatic actions.</p>
      </aside>
      <main className="flex items-center justify-center bg-canvas px-5 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 text-lg font-semibold lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white"><Satellite className="h-5 w-5" /></span>
            OpsPilot AI
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
