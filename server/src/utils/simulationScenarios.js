// Fixed fingerprints, so clicking "simulate" repeatedly demonstrates deduplication.
export const SCENARIOS = {
  "db-pool": {
    title: "Database connection failure",
    message: "Connection pool exhausted: 20/20 connections in use, requests queuing",
    severity: "CRITICAL",
  },
  latency: {
    title: "High API latency",
    message: "p95 latency above 2s for the last 5 minutes",
    severity: "HIGH",
  },
  errors: {
    title: "Elevated 5xx error rate",
    message: "5xx responses at 8% of traffic, up from a 0.2% baseline",
    severity: "HIGH",
  },
  memory: {
    title: "Memory usage above 85%",
    message: "Container memory at 87% and rising",
    severity: "MEDIUM",
  },
};