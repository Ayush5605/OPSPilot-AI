import {
  SEVERITY_TONE, INCIDENT_STATUS_TONE, SERVICE_STATUS_TONE, PRIORITY_TONE, ROLE_TONE, SERVICE_DOT,
} from "../../utils/constants";
import { titleCase } from "../../utils/format";

export function Badge({ tone = "bg-slate-100 text-slate-700 ring-slate-200", children, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tone} ${className}`}>
      {children}
    </span>
  );
}

export const SeverityBadge = ({ value }) => <Badge tone={SEVERITY_TONE[value]}>{titleCase(value)}</Badge>;
export const StatusBadge = ({ value }) => <Badge tone={INCIDENT_STATUS_TONE[value]}>{titleCase(value)}</Badge>;
export const PriorityBadge = ({ value }) => <Badge tone={PRIORITY_TONE[value]}>{titleCase(value)}</Badge>;
export const RoleBadge = ({ value }) => <Badge tone={ROLE_TONE[value]}>{titleCase(value)}</Badge>;

export const ServiceStatusBadge = ({ value }) => (
  <Badge tone={SERVICE_STATUS_TONE[value]}>
    <span className={`h-1.5 w-1.5 rounded-full ${SERVICE_DOT[value]}`} />
    {titleCase(value)}
  </Badge>
);
