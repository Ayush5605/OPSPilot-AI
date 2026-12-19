const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export const timeAgo = (value) => {
  if (!value) return "-";
  const diff = new Date(value).getTime() - Date.now();
  const s = Math.round(diff / 1000);
  const abs = Math.abs(s);
  if (abs < 45) return "just now";
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(s / 86400), "day");
  return formatDate(value);
};

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "-";

export const formatShortDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export const formatDuration = (ms) => {
  if (ms == null) return "-";
  const m = Math.round(ms / 60000);
  if (m < 1) return "under 1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
};

export const formatMinutes = (min) => (min == null ? "-" : formatDuration(min * 60000));

export const titleCase = (s = "") =>
  s.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

export const localTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};
