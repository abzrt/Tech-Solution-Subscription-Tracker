import { describe, it, expect } from "vitest";
import {
  createProjectSchema,
  createSubscriptionSchema,
  generateBillingSchema,
  ingestMetricSchema,
  updateSettingsSchema,
} from "@/lib/validators";
import { escapeCsvValue } from "@/lib/formatters";

describe("validators & formatters", () => {
  it("validates createProjectSchema and rejects invalid productionUrl", () => {
    const valid = createProjectSchema.safeParse({
      name: "TECH Analytics",
      productionUrl: "https://analytics.techsolution.id/health",
    });
    expect(valid.success).toBe(true);

    const invalidUrl = createProjectSchema.safeParse({
      name: "TECH Analytics",
      productionUrl: "ftp://invalid.local",
    });
    expect(invalidUrl.success).toBe(false);
  });

  it("validates ingestMetricSchema strictly", () => {
    const valid = ingestMetricSchema.safeParse({
      metricType: "API_CALLS",
      quantity: 1250,
      metadata: { region: "ap-southeast-1" },
    });
    expect(valid.success).toBe(true);

    const negativeQty = ingestMetricSchema.safeParse({
      metricType: "API_CALLS",
      quantity: -10,
    });
    expect(negativeQty.success).toBe(false);
  });

  it("enforces model-specific pricing rules in createSubscriptionSchema", () => {
    const fixedMissingFee = createSubscriptionSchema.safeParse({
      projectId: "proj_1",
      planName: "Fixed Plan",
      clientName: "PT Client",
      billingModel: "FIXED",
      baseFee: 0,
    });
    expect(fixedMissingFee.success).toBe(false);

    const usageMissingRate = createSubscriptionSchema.safeParse({
      projectId: "proj_1",
      planName: "Usage Plan",
      clientName: "PT Client",
      billingModel: "USAGE_BASED",
      unitRate: 0,
    });
    expect(usageMissingRate.success).toBe(false);

    const validTiered = createSubscriptionSchema.safeParse({
      projectId: "proj_1",
      planName: "Tiered Plan",
      clientName: "PT Client",
      billingModel: "TIERED_OVERAGE",
      baseFee: 5000000,
      includedUnits: 10000,
      overageRate: 200,
    });
    expect(validTiered.success).toBe(true);
  });

  it("validates YYYY-MM periodLabel in generateBillingSchema", () => {
    expect(generateBillingSchema.safeParse({ periodLabel: "2026-12" }).success).toBe(
      true
    );
    expect(generateBillingSchema.safeParse({ periodLabel: "2026-13" }).success).toBe(
      false
    );
  });

  it("validates updateSettingsSchema bounds", () => {
    expect(
      updateSettingsSchema.safeParse({
        defaultCurrency: "IDR",
        usdToIdrRate: 16200,
        latencyThresholdMs: 800,
      }).success
    ).toBe(true);

    expect(
      updateSettingsSchema.safeParse({
        latencyThresholdMs: 10,
      }).success
    ).toBe(false);
  });

  it("escapes CSV values containing commas or quotes", () => {
    expect(escapeCsvValue("Simple")).toBe("Simple");
    expect(escapeCsvValue('PT "Maju", Tbk')).toBe('"PT ""Maju"", Tbk"');
    expect(escapeCsvValue(null)).toBe("");
  });
});
