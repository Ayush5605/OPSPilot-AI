import { z } from "zod";

const validTz = (tz) => {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

// Reporting window and timezone are explicit, so day buckets are consistent
export const analyticsQuerySchema = {
  query: z.object({
    days: z.coerce.number().int().min(1).max(90).default(30),
    tz: z.string().trim().max(64).refine(validTz, "Invalid timezone").default("UTC"),
  }),
};