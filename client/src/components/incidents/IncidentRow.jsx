import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import { SeverityBadge, StatusBadge } from "../common/Badge";
import Avatar from "../common/Avatar";
import { timeAgo } from "../../utils/format";

// Used by the dashboard list and the incidents table
export default function IncidentRow({ incident }) {
  const service = incident.serviceId;
  return (
    <Link to={`/incidents/${incident._id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
      <SeverityBadge value={incident.severity} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
          {incident.title}
          {incident.escalatedAt && <Flame className="h-3.5 w-3.5 shrink-0 text-orange-600" aria-label="Escalated" />}
        </p>
        <p className="truncate text-xs text-slate-500">
          {service?.name} · {incident.alertCount} alert{incident.alertCount === 1 ? "" : "s"} · {timeAgo(incident.createdAt)}
        </p>
      </div>
      <div className="hidden items-center gap-2 sm:flex">
        {incident.assignedTo ? <Avatar name={incident.assignedTo.name} size="sm" /> : <span className="text-xs text-slate-400">Unassigned</span>}
      </div>
      <StatusBadge value={incident.status} />
    </Link>
  );
}
