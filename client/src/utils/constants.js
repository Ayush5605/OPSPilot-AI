export const ROLE_RANK = { VIEWER: 1, ENGINEER: 2, ADMIN: 3, OWNER: 4 };
export const hasRole = (role, min) => (ROLE_RANK[role] || 0) >= ROLE_RANK[min];

export const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
export const INCIDENT_STATUSES = ["OPEN", "ACKNOWLEDGED", "INVESTIGATING", "RESOLVED", "CLOSED"];
export const ALERT_STATUSES = ["NEW", "ACKNOWLEDGED", "PROCESSED", "IGNORED"];
export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
export const TASK_PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW"];
export const ENVIRONMENTS = ["PRODUCTION", "STAGING", "DEVELOPMENT"];
export const SERVICE_STATUSES = ["HEALTHY", "DEGRADED", "DOWN", "UNKNOWN"];
export const ASSIGNABLE_ROLES = ["ADMIN", "ENGINEER", "VIEWER"];

export const SCENARIOS = [
  { value: "db-pool", label: "Database pool exhausted (critical)" },
  { value: "latency", label: "High API latency (high)" },
  { value: "errors", label: "Elevated 5xx rate (high)" },
  { value: "memory", label: "Memory above 85% (medium)" },
];

export const SEVERITY_COLORS = {
  CRITICAL: "#dc2626",
  HIGH: "#ea580c",
  MEDIUM: "#d97706",
  LOW: "#64748b",
};

// Full class strings so Tailwind can see them
export const SEVERITY_TONE = {
  CRITICAL: "bg-red-50 text-red-700 ring-red-200",
  HIGH: "bg-orange-50 text-orange-700 ring-orange-200",
  MEDIUM: "bg-amber-50 text-amber-800 ring-amber-200",
  LOW: "bg-slate-100 text-slate-700 ring-slate-200",
};

export const INCIDENT_STATUS_TONE = {
  OPEN: "bg-red-50 text-red-700 ring-red-200",
  ACKNOWLEDGED: "bg-amber-50 text-amber-800 ring-amber-200",
  INVESTIGATING: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const SERVICE_STATUS_TONE = {
  HEALTHY: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  DEGRADED: "bg-amber-50 text-amber-800 ring-amber-200",
  DOWN: "bg-red-50 text-red-700 ring-red-200",
  UNKNOWN: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const SERVICE_DOT = {
  HEALTHY: "bg-emerald-500",
  DEGRADED: "bg-amber-500",
  DOWN: "bg-red-500",
  UNKNOWN: "bg-slate-400",
};

export const PRIORITY_TONE = {
  URGENT: "bg-red-50 text-red-700 ring-red-200",
  HIGH: "bg-orange-50 text-orange-700 ring-orange-200",
  MEDIUM: "bg-amber-50 text-amber-800 ring-amber-200",
  LOW: "bg-slate-100 text-slate-700 ring-slate-200",
};

export const ROLE_TONE = {
  OWNER: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  ADMIN: "bg-sky-50 text-sky-700 ring-sky-200",
  ENGINEER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  VIEWER: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const EVENT_LABELS = {
  INCIDENT_CREATED: "Incident created",
  ALERT_ATTACHED: "Alert attached",
  INCIDENT_ACKNOWLEDGED: "Acknowledged",
  INCIDENT_ASSIGNED: "Assignment changed",
  STATUS_CHANGED: "Status changed",
  INCIDENT_UPDATED: "Incident updated",
  SEVERITY_CHANGED: "Severity changed",
  AI_ANALYSIS_COMPLETED: "AI analysis completed",
  AI_ANALYSIS_FAILED: "AI analysis failed",
  TASK_CREATED: "Task created",
  TASK_COMPLETED: "Task completed",
  INCIDENT_RESOLVED: "Resolved",
  INCIDENT_CLOSED: "Closed",
  INCIDENT_ESCALATED: "Escalated",
};
