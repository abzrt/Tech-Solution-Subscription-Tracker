import { describe, it, expect } from "vitest";
import {
  calculateSubscriptionFee,
  convertCurrency,
  summarizeRevenueByCurrency,
} from "@/services/feeCalculatorService";

describe("feeCalculatorService", () => {
  describe("calculateSubscriptionFee", () => {
    it("calculates FIXED monthly fee in IDR", () => {
      const result = calculateSubscriptionFee({
        billingModel: "FIXED",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 12000000,
        unitRate: 0,
        includedUnits: 0,
        overageRate: 0,
        usageTotal: 500,
      });

      expect(result.baseAmount).toBe(12000000);
      expect(result.usageAmount).toBe(0);
      expect(result.overageAmount).toBe(0);
      expect(result.totalAmount).toBe(12000000);
      expect(result.currency).toBe("IDR");
    });

    it("prorates FIXED YEARLY fee to monthly by default", () => {
      const result = calculateSubscriptionFee({
        billingModel: "FIXED",
        billingCycle: "YEARLY",
        currency: "USD",
        baseFee: 4800,
        unitRate: 0,
        includedUnits: 0,
        overageRate: 0,
        usageTotal: 0,
      });

      expect(result.baseAmount).toBe(400);
      expect(result.totalAmount).toBe(400);
    });

    it("keeps full YEARLY fee when prorateYearlyToMonthly is false", () => {
      const result = calculateSubscriptionFee({
        billingModel: "FIXED",
        billingCycle: "YEARLY",
        currency: "USD",
        baseFee: 4800,
        unitRate: 0,
        includedUnits: 0,
        overageRate: 0,
        usageTotal: 0,
        prorateYearlyToMonthly: false,
      });

      expect(result.totalAmount).toBe(4800);
    });

    it("calculates USAGE_BASED fee in USD with 2-decimal precision", () => {
      const result = calculateSubscriptionFee({
        billingModel: "USAGE_BASED",
        billingCycle: "MONTHLY",
        currency: "USD",
        baseFee: 0,
        unitRate: 0.006,
        includedUnits: 0,
        overageRate: 0,
        usageTotal: 148500,
      });

      expect(result.baseAmount).toBe(0);
      expect(result.usageAmount).toBe(891);
      expect(result.totalAmount).toBe(891);
    });

    it("calculates TIERED_OVERAGE when usage exceeds includedUnits", () => {
      const result = calculateSubscriptionFee({
        billingModel: "TIERED_OVERAGE",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 8500000,
        unitRate: 0,
        includedUnits: 50000,
        overageRate: 150,
        usageTotal: 64200,
      });

      expect(result.baseAmount).toBe(8500000);
      expect(result.overageUnits).toBe(14200);
      expect(result.overageAmount).toBe(2130000);
      expect(result.totalAmount).toBe(10630000);
    });

    it("calculates TIERED_OVERAGE with zero overage when usage is within includedUnits", () => {
      const result = calculateSubscriptionFee({
        billingModel: "TIERED_OVERAGE",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 6000000,
        unitRate: 0,
        includedUnits: 100,
        overageRate: 45000,
        usageTotal: 85,
      });

      expect(result.overageUnits).toBe(0);
      expect(result.overageAmount).toBe(0);
      expect(result.totalAmount).toBe(6000000);
    });

    it("guards against negative or NaN usage inputs", () => {
      const result = calculateSubscriptionFee({
        billingModel: "USAGE_BASED",
        billingCycle: "MONTHLY",
        currency: "USD",
        baseFee: -100,
        unitRate: 0.5,
        includedUnits: 0,
        overageRate: 0,
        usageTotal: -50,
      });

      expect(result.totalAmount).toBe(0);
    });
  });

  describe("convertCurrency & summarizeRevenueByCurrency", () => {
    it("converts USD to IDR and IDR to USD accurately", () => {
      expect(convertCurrency(100, "USD", "IDR", 16200)).toBe(1620000);
      expect(convertCurrency(1620000, "IDR", "USD", 16200)).toBe(100);
      expect(convertCurrency(500, "USD", "USD", 16200)).toBe(500);
    });

    it("summarizes mixed IDR and USD revenue items", () => {
      const summary = summarizeRevenueByCurrency(
        [
          { amount: 10000000, currency: "IDR" },
          { amount: 5000000, currency: "IDR" },
          { amount: 1000, currency: "USD" },
        ],
        16000
      );

      expect(summary.totalIdr).toBe(15000000);
      expect(summary.totalUsd).toBe(1000);
      expect(summary.combinedInIdr).toBe(31000000);
      expect(summary.combinedInUsd).toBe(1937.5);
    });
  });
});
