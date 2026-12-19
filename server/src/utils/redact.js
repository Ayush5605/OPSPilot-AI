// Best-effort redaction before anything leaves our servers. Order matters:
// specific patterns first, generic key=value patterns last.
const PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
  [/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[REDACTED_JWT]"],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]"],
  [/\bops_[a-f0-9]{16,}\b/gi, "[REDACTED_API_KEY]"],
  [/\bgsk_[A-Za-z0-9]{16,}\b/g, "[REDACTED_API_KEY]"],
  [/\b(?:sk|pk|rk)[-_](?:live|test)?[-_]?[A-Za-z0-9]{16,}\b/g, "[REDACTED_API_KEY]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
  [/\b(mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|amqps?):\/\/[^\s'"]+/gi, "$1://[REDACTED_CONNECTION_STRING]"],
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s:@/]+:[^\s@/]+@/gi, "$1[REDACTED]@"],
  [
    /\b(password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|authorization)\b(["']?\s*[:=]\s*["']?)([^\s"',;&]+)/gi,
    "$1$2[REDACTED]",
  ],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]"],
];

export const redact = (text = "") => PATTERNS.reduce((out, [re, sub]) => out.replace(re, sub), String(text));

export const truncate = (text = "", max = 500) => (text.length > max ? `${text.slice(0, max)}…[truncated]` : text);