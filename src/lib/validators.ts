import { z } from "zod";

export const PROJECT_STATUSES = [
  "ACTIVE",
  "MAINTENANCE",
  "PAUSED",
  "ARCHIVED",
] as const;

export const HEALTH_STATUSES = ["UP", "DEGRADED", "DOWN"] as const;

export const BILLING_MODELS = [
  "FIXED",
  "USAGE_BASED",
  "TIERED_OVERAGE",
] as const;

export const BILLING_CYCLES = ["MONTHLY", "YEARLY"] as const;

export const CURRENCIES = ["IDR", "USD"] as const;

export const METRIC_TYPES = [
  "API_CALLS",
  "ACTIVE_USERS",
  "STORAGE_GB",
  "TRANSACTIONS",
  "BANDWIDTH_GB",
] as const;

export const BILLING_STATUSES = ["DRAFT", "SENT", "PAID"] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type HealthStatus = (typeof HEALTH_STATUSES)[number];
export type BillingModel = (typeof BILLING_MODELS)[number];
export type BillingCycle = (typeof BILLING_CYCLES)[number];
export type Currency = (typeof CURRENCIES)[number];
export type MetricType = (typeof METRIC_TYPES)[number];
export type BillingStatus = (typeof BILLING_STATUSES)[number];

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val === "" ? null : val))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http(s) URL" }
  );

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens")
    .min(2)
    .max(120)
    .optional(),
  description: z.string().trim().max(500).optional().nullable(),
  clientName: z.string().trim().max(120).optional().nullable(),
  repoOwner: z.string().trim().max(100).optional().nullable(),
  repoName: z.string().trim().max(100).optional().nullable(),
  repoUrl: optionalUrlSchema,
  isPrivate: z.boolean().optional().default(false),
  defaultBranch: z.string().trim().min(1).max(60).optional().default("main"),
  language: z.string().trim().max(60).optional().nullable(),
  productionUrl: optionalUrlSchema,
  status: z.enum(PROJECT_STATUSES).optional().default("ACTIVE"),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  clientName: z.string().trim().max(120).optional().nullable(),
  repoOwner: z.string().trim().max(100).optional().nullable(),
  repoName: z.string().trim().max(100).optional().nullable(),
  repoUrl: optionalUrlSchema,
  defaultBranch: z.string().trim().min(1).max(60).optional(),
  language: z.string().trim().max(60).optional().nullable(),
  productionUrl: optionalUrlSchema,
  status: z.enum(PROJECT_STATUSES).optional(),
});

export const githubSyncSchema = z.object({
  username: z.string().trim().max(100).optional(),
});

export const healthCheckRequestSchema = z.object({
  projectId: z.string().trim().min(1).optional(),
});

export const ingestMetricSchema = z.object({
  metricType: z.enum(METRIC_TYPES),
  quantity: z
    .number({ invalid_type_error: "Quantity must be a number" })
    .finite("Quantity must be a finite number")
    .positive("Quantity must be greater than 0"),
  metadata: z.record(z.unknown()).optional(),
  recordedAt: z.string().datetime().optional(),
});

export const createSubscriptionSchema = z
  .object({
    projectId: z.string().trim().min(1, "Project is required"),
    planName: z.string().trim().min(2, "Plan name must be at least 2 characters").max(120),
    clientName: z.string().trim().min(2, "Client name must be at least 2 characters").max(120),
    billingModel: z.enum(BILLING_MODELS),
    billingCycle: z.enum(BILLING_CYCLES).default("MONTHLY"),
    currency: z.enum(CURRENCIES).default("IDR"),
    baseFee: z.coerce.number().min(0, "Base fee cannot be negative").default(0),
    unitRate: z.coerce.number().min(0, "Unit rate cannot be negative").default(0),
    includedUnits: z.coerce.number().min(0, "Included units cannot be negative").default(0),
    overageRate: z.coerce.number().min(0, "Overage rate cannot be negative").default(0),
    metricType: z.enum(METRIC_TYPES).default("API_CALLS"),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.billingModel === "FIXED" && data.baseFee <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["baseFee"],
        message: "Fixed plan requires a base fee greater than 0",
      });
    }
    if (data.billingModel === "USAGE_BASED" && data.unitRate <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unitRate"],
        message: "Usage-based plan requires a unit rate greater than 0",
      });
    }
    if (data.billingModel === "TIERED_OVERAGE" && data.baseFee <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["baseFee"],
        message: "Tiered overage plan requires a base fee greater than 0",
      });
    }
  });

export const updateSubscriptionSchema = z.object({
  planName: z.string().trim().min(2).max(120).optional(),
  clientName: z.string().trim().min(2).max(120).optional(),
  billingModel: z.enum(BILLING_MODELS).optional(),
  billingCycle: z.enum(BILLING_CYCLES).optional(),
  currency: z.enum(CURRENCIES).optional(),
  baseFee: z.coerce.number().min(0).optional(),
  unitRate: z.coerce.number().min(0).optional(),
  includedUnits: z.coerce.number().min(0).optional(),
  overageRate: z.coerce.number().min(0).optional(),
  metricType: z.enum(METRIC_TYPES).optional(),
  isActive: z.boolean().optional(),
});

export const generateBillingSchema = z.object({
  periodLabel: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Period label must follow YYYY-MM format")
    .optional(),
  subscriptionId: z.string().trim().min(1).optional(),
});

export const updateBillingStatusSchema = z.object({
  status: z.enum(BILLING_STATUSES),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateSettingsSchema = z.object({
  githubUsername: z.string().trim().max(100).optional(),
  defaultCurrency: z.enum(CURRENCIES).optional(),
  usdToIdrRate: z.coerce
    .number()
    .min(1000, "Exchange rate must be at least 1,000")
    .max(100000, "Exchange rate seems too high")
    .optional(),
  latencyThresholdMs: z.coerce
    .number()
    .int()
    .min(50, "Threshold must be at least 50ms")
    .max(30000, "Threshold cannot exceed 30,000ms")
    .optional(),
});
