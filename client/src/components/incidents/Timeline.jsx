import {
  Siren, Paperclip, CheckCircle2, UserPlus, ArrowRightLeft, Pencil, Sparkles, AlertTriangle, ListPlus, ListChecks, Lock, Flame, Gauge,
} from "lucide-react";
import { EVENT_LABELS } from "../../utils/constants";
import { formatDate, timeAgo } from "../../utils/format";

const ICONS = {
  INCIDENT_CREATED: [Siren, "bg-red-50 text-red-600"],
  ALERT_ATTACHED: [Paperclip, "bg-slate-100 text-slate-600"],
  INCIDENT_ACKNOWLEDGED: [CheckCircle2, "bg-amber-50 text-amber-700"],
  INCIDENT_ASSIGNED: [UserPlus, "bg-sky-50 text-sky-700"],
  STATUS_CHANGED: [ArrowRightLeft, "bg-indigo-50 text-indigo-700"],
  INCIDENT_UPDATED: [Pencil, "bg-slate-100 text-slate-600"],
  SEVERITY_CHANGED: [Gauge, "bg-orange-50 text-orange-700"],
  AI_ANALYSIS_COMPLETED: [Sparkles, "bg-violet-50 text-violet-700"],
  AI_ANALYSIS_FAILED: [AlertTriangle, "bg-red-50 text-red-600"],
  TASK_CREATED: [ListPlus, "bg-emerald-50 text-emerald-700"],
  TASK_COMPLETED: [ListChecks, "bg-emerald-50 text-emerald-700"],
  INCIDENT_RESOLVED: [CheckCircle2, "bg-emerald-50 text-emerald-700"],
  INCIDENT_CLOSED: [Lock, "bg-slate-100 text-slate-600"],
  INCIDENT_ESCALATED: [Flame, "bg-orange-50 text-orange-700"],
};

export default function Timeline({ events }) {
  if (!events?.length) return <p className="px-5 py-6 text-sm text-slate-500">No activity recorded yet.</p>;
  return (
    <ol className="px-5 py-4">
      {events.map((e, i) => {
        const [Icon, tone] = ICONS[e.eventType] || ICONS.INCIDENT_UPDATED;
        return (
          <li key={e._id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < events.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-line" aria-hidden />}
            <span className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-medium text-ink">{EVENT_LABELS[e.eventType] || e.eventType}</p>
              {e.description && <p className="break-words text-sm text-slate-600">{e.description}</p>}
              <p className="mt-0.5 text-xs text-slate-400" title={formatDate(e.createdAt)}>
                {e.actorId?.name || "System"} · {timeAgo(e.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
