import { z } from "zod";
import { objectId, paginationQuery } from "./common.validators.js";
import { SEVERITIES, ENVIRONMENTS, ALERT_STATUS } from "../utils/constants.js";
import { SCENARIOS } from "../utils/simulationScenarios.js";

// Integrations often send lowercase values ("critical"), so accept any case
const upper = (values) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v), z.enum(values));

export const alertPayloadSchema = {
  body: z.object({
    source: z.string().trim().min(1).max(100).default("webhook"),
    service: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(300),
    message: z.string().trim().max(5000).default(""),
    severity: upper(SEVERITIES),
    environment: upper(ENVIRONMENTS).default("PRODUCTION"),
    fingerprint: z.string().trim().min(1).max(200).optional(),
  }),
};

export const simulateSchema = {
  body: z
    .object({
      serviceId: objectId.optional(),
      scenario: z.enum(Object.keys(SCENARIOS)).optional(),
    })
    .default({}),
};

export const listAlertsSchema = {
  query: paginationQuery.extend({
    status: z.enum(ALERT_STATUS).optional(),
    severity: z.enum(SEVERITIES).optional(),
    serviceId: objectId.optional(),
    incidentId: objectId.optional(),
  }),
};

const params = z.object({ workspaceId: objectId, alertId: objectId });
export const alertIdSchema = { params };
export const updateAlertSchema = {
  params,
  body: z.object({ status: z.enum(ALERT_STATUS) }).strict(),
};