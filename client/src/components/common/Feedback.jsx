import { Loader2, AlertTriangle, Inbox } from "lucide-react";
import Button from "./Button";

export const Spinner = ({ className = "h-5 w-5" }) => <Loader2 className={`animate-spin text-indigo-600 ${className}`} />;

export const PageLoader = ({ label = "Loading" }) => (
  <div className="flex min-h-[40vh] items-center justify-center gap-3 text-sm text-slate-500" role="status">
    <Spinner /> {label}
  </div>
);

export function ErrorState({ error, onRetry, title = "Could not load this" }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="h-8 w-8 text-red-500" />
      <div>
        <p className="font-medium text-red-800">{title}</p>
        <p className="mt-1 text-sm text-red-700">{error?.message || "Try again in a moment."}</p>
      </div>
      {onRetry && <Button variant="secondary" size="sm" onClick={() => onRetry()}>Try again</Button>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon className="h-9 w-9 text-slate-300" />
      <p className="font-medium text-slate-700">{title}</p>
      {message && <p className="max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
