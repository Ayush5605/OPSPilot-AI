import { Incident } from "../Models/Incident.model.js";
import { Alert } from "../Models/Alert.model.js";
import { Service } from "../Models/Service.model.js";
import { Task } from "../Models/Task.model.js";
import { IncidentEvent } from "../Models/IncidentEvent.model.js";
import { ACTIVE_INCIDENT_STATUSES as ACTIVE, SEVERITIES } from "../utils/constants.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const rangeStart = (days) => new Date(Date.now() - days * DAY_MS);
const toMinutes = (ms) => (ms == null ? null : Math.round(ms / 6000) / 10);
const countIf = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });

// "YYYY-MM-DD" for a date in the reporting timezone (en-CA formats as ISO date)
const dayKey = (date, tz) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

const dayKeys = (days, tz) => {
  const keys = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(new Date(now - i * DAY_MS), tz);
    if (!keys.includes(k)) keys.push(k);
  }
  return keys;
};

const dayExpr = (field, tz) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: tz } });

// ---------- MTTR ----------
// Resolution time = resolvedAt - createdAt. Only incidents RESOLVED inside the window,
// with valid timestamps (resolvedAt >= createdAt), are counted.
const computeMttr = async (workspaceId, days, tz) => {
  const [res] = await Incident.aggregate([
    { $match: { workspaceId, resolvedAt: { $gte: rangeStart(days) }, $expr: { $gte: ["$resolvedAt", "$createdAt"] } } },
    {
      $project: {
        severity: 1,
        duration: { $subtract: ["$resolvedAt", "$createdAt"] },
        day: dayExpr("$resolvedAt", tz),
      },
    },
    {
      $facet: {
        overall: [
          { $group: { _id: null, avg: { $avg: "$duration" }, min: { $min: "$duration" }, max: { $max: "$duration" }, count: { $sum: 1 } } },
        ],
        bySeverity: [{ $group: { _id: "$severity", avg: { $avg: "$duration" }, count: { $sum: 1 } } }],
        daily: [{ $group: { _id: "$day", avg: { $avg: "$duration" }, count: { $sum: 1 } } }],
      },
    },
  ]);

  const o = res.overall[0];
  const overall = {
    resolvedCount: o?.count ?? 0,
    mttrMs: o ? Math.round(o.avg) : null,
    mttrMinutes: toMinutes(o?.avg),
    fastestMs: o?.min ?? null,
    slowestMs: o?.max ?? null,
  };

  const bySeverity = SEVERITIES.map((severity) => {
    const r = res.bySeverity.find((x) => x._id === severity);
    return { severity, resolvedCount: r?.count ?? 0, mttrMs: r ? Math.round(r.avg) : null, mttrMinutes: toMinutes(r?.avg) };
  });

  const dailyMap = new Map(res.daily.map((d) => [d._id, d]));
  const daily = dayKeys(days, tz).map((date) => {
    const d = dailyMap.get(date);
    return { date, resolvedCount: d?.count ?? 0, mttrMs: d ? Math.round(d.avg) : null, mttrMinutes: toMinutes(d?.avg) };
  });

  return { overall, bySeverity, daily };
};

export const mttrReport = async (workspaceId, { days, tz }) => ({
  days,
  timezone: tz,
  ...(await computeMttr(workspaceId, days, tz)),
});

// ---------- Incident trends ----------
export const incidentTrends = async (workspaceId, { days, tz }) => {
  const match = { $match: { workspaceId, createdAt: { $gte: rangeStart(days) } } };

  const [perDay, byStatusRows] = await Promise.all([
    Incident.aggregate([
      match,
      { $group: { _id: { day: dayExpr("$createdAt", tz), severity: "$severity" }, count: { $sum: 1 } } },
    ]),
    Incident.aggregate([match, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const byDay = new Map();
  for (const r of perDay) {
    const d = byDay.get(r._id.day) ?? {};
    d[r._id.severity] = r.count;
    byDay.set(r._id.day, d);
  }

  const totals = Object.fromEntries(SEVERITIES.map((s) => [s, 0]));
  let grandTotal = 0;
  const series = dayKeys(days, tz).map((date) => {
    const d = byDay.get(date) ?? {};
    const row = { date, total: 0 };
    for (const s of SEVERITIES) {
      row[s] = d[s] ?? 0;
      row.total += row[s];
      totals[s] += row[s];
    }
    grandTotal += row.total;
    return row;
  });

  return {
    days,
    timezone: tz,
    series, // one row per day, zeros filled in, ready for a chart
    totals: { ...totals, total: grandTotal },
    byStatus: Object.fromEntries(byStatusRows.map((r) => [r._id, r.count])),
  };
};

// ---------- Service reliability ----------
// Deliberately NOT an uptime percentage: we have no uptime measurements.
// We report current status (derived from active incidents) plus incident counts.
export const serviceReliability = async (workspaceId, { days }) => {
  const [services, inRange, activeNow] = await Promise.all([
    Service.find({ workspaceId }).select("name environment status").lean(),
    Incident.aggregate([
      { $match: { workspaceId, createdAt: { $gte: rangeStart(days) } } },
      {
        $group: {
          _id: "$serviceId",
          incidents: { $sum: 1 },
          critical: countIf({ $eq: ["$severity", "CRITICAL"] }),
          alerts: { $sum: "$alertCount" },
          lastIncidentAt: { $max: "$createdAt" },
          avgResolveMs: {
            $avg: { $cond: [{ $gte: ["$resolvedAt", "$createdAt"] }, { $subtract: ["$resolvedAt", "$createdAt"] }, null] },
          },
        },
      },
    ]),
    Incident.aggregate([
      { $match: { workspaceId, status: { $in: ACTIVE } } },
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
    ]),
  ]);

  const rangeMap = new Map(inRange.map((r) => [String(r._id), r]));
  const activeMap = new Map(activeNow.map((r) => [String(r._id), r.count]));

  const rows = services.map((s) => {
    const r = rangeMap.get(String(s._id));
    return {
      serviceId: s._id,
      name: s.name,
      environment: s.environment,
      status: s.status,
      activeIncidents: activeMap.get(String(s._id)) ?? 0,
      incidentsInRange: r?.incidents ?? 0,
      criticalInRange: r?.critical ?? 0,
      alertsInRange: r?.alerts ?? 0,
      lastIncidentAt: r?.lastIncidentAt ?? null,
      avgResolveMinutes: toMinutes(r?.avgResolveMs), // for incidents created in the window
    };
  });

  rows.sort((a, b) => b.activeIncidents - a.activeIncidents || b.incidentsInRange - a.incidentsInRange);
  return { days, services: rows };
};

// ---------- Dashboard overview ----------
export const overview = async (workspaceId, { days, tz }) => {
  const start = rangeStart(days);
  const now = new Date();

  const [activeAgg, createdInRange, resolvedInRange, mttr, alertsLast24h, serviceAgg, taskAgg, overdueTasks, recent] =
    await Promise.all([
      Incident.aggregate([
        { $match: { workspaceId, status: { $in: ACTIVE } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            critical: countIf({ $eq: ["$severity", "CRITICAL"] }),
            unassigned: countIf({ $eq: [{ $ifNull: ["$assignedTo", null] }, null] }),
            escalated: countIf({ $ne: [{ $ifNull: ["$escalatedAt", null] }, null] }),
            open: countIf({ $eq: ["$status", "OPEN"] }),
            acknowledged: countIf({ $eq: ["$status", "ACKNOWLEDGED"] }),
            investigating: countIf({ $eq: ["$status", "INVESTIGATING"] }),
          },
        },
      ]),
      Incident.countDocuments({ workspaceId, createdAt: { $gte: start } }),
      Incident.countDocuments({ workspaceId, resolvedAt: { $gte: start } }),
      computeMttr(workspaceId, days, tz),
      Alert.countDocuments({ workspaceId, receivedAt: { $gte: new Date(Date.now() - DAY_MS) } }),
      Service.aggregate([{ $match: { workspaceId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Task.aggregate([{ $match: { workspaceId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Task.countDocuments({ workspaceId, status: { $ne: "DONE" }, dueDate: { $lt: now } }),
      IncidentEvent.find({ workspaceId })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("actorId", "name")
        .populate("incidentId", "title severity")
        .lean(),
    ]);

  const a = activeAgg[0] ?? {};
  const serviceCounts = Object.fromEntries(serviceAgg.map((r) => [r._id, r.count]));
  const taskCounts = Object.fromEntries(taskAgg.map((r) => [r._id, r.count]));

  return {
    rangeDays: days,
    timezone: tz,
    incidents: {
      active: a.total ?? 0,
      critical: a.critical ?? 0,
      unassigned: a.unassigned ?? 0,
      escalated: a.escalated ?? 0,
      byStatus: { OPEN: a.open ?? 0, ACKNOWLEDGED: a.acknowledged ?? 0, INVESTIGATING: a.investigating ?? 0 },
      createdInRange,
      resolvedInRange,
    },
    mttr: mttr.overall,
    alertsLast24h,
    services: {
      total: Object.values(serviceCounts).reduce((x, y) => x + y, 0),
      HEALTHY: serviceCounts.HEALTHY ?? 0,
      DEGRADED: serviceCounts.DEGRADED ?? 0,
      DOWN: serviceCounts.DOWN ?? 0,
      UNKNOWN: serviceCounts.UNKNOWN ?? 0,
    },
    tasks: {
      TODO: taskCounts.TODO ?? 0,
      IN_PROGRESS: taskCounts.IN_PROGRESS ?? 0,
      DONE: taskCounts.DONE ?? 0,
      overdue: overdueTasks,
    },
    recentActivity: recent,
  };
};