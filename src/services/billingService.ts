import { billingRepository, type BillingFilter } from "@/repositories/billingRepository";
import { subscriptionRepository } from "@/repositories/subscriptionRepository";
import { usageMetricRepository } from "@/repositories/usageMetricRepository";
import { calculateSubscriptionFee } from "@/services/feeCalculatorService";
import { AppError } from "@/lib/apiResponse";
import {
  escapeCsvValue,
  getCurrentPeriodLabel,
  getPeriodBounds,
} from "@/lib/formatters";
import type { BillingStatus } from "@/lib/validators";

export const billingService = {
  async generateStatements(options: {
    periodLabel?: string;
    subscriptionId?: string;
  }) {
    const periodLabel = options.periodLabel || getCurrentPeriodLabel();
    const { start, end } = getPeriodBounds(periodLabel);

    const subscriptions = options.subscriptionId
      ? (() => {
          return subscriptionRepository
            .findById(options.subscriptionId)
            .then((s) => (s ? [s] : []));
        })()
      : subscriptionRepository.findAll(true);

    const resolvedSubs = await subscriptions;
    if (options.subscriptionId && resolvedSubs.length === 0) {
      throw new AppError("Subscription plan not found.", 404, "NOT_FOUND");
    }

    const createdOrUpdated = [];

    for (const sub of resolvedSubs) {
      const existing = await billingRepository.findBySubscriptionAndPeriod(
        sub.id,
        periodLabel
      );

      // Do not overwrite already PAID statements
      if (existing && existing.status === "PAID") {
        createdOrUpdated.push(existing);
        continue;
      }

      const usageTotal = await usageMetricRepository.sumByProjectAndType(
        sub.projectId,
        sub.metricType,
        start,
        end
      );

      const breakdown = calculateSubscriptionFee({
        billingModel: sub.billingModel,
        billingCycle: sub.billingCycle,
        currency: sub.currency,
        baseFee: sub.baseFee,
        unitRate: sub.unitRate,
        includedUnits: sub.includedUnits,
        overageRate: sub.overageRate,
        usageTotal,
        prorateYearlyToMonthly: true,
      });

      if (existing) {
        const updated = await billingRepository.update(existing.id, {
          usageTotal,
          baseAmount: breakdown.baseAmount,
          usageAmount: breakdown.usageAmount,
          overageAmount: breakdown.overageAmount,
          totalAmount: breakdown.totalAmount,
          currency: sub.currency,
        });
        createdOrUpdated.push(updated);
      } else {
        const created = await billingRepository.create({
          subscriptionId: sub.id,
          projectId: sub.projectId,
          periodStart: start,
          periodEnd: end,
          periodLabel,
          usageTotal,
          baseAmount: breakdown.baseAmount,
          usageAmount: breakdown.usageAmount,
          overageAmount: breakdown.overageAmount,
          totalAmount: breakdown.totalAmount,
          currency: sub.currency,
          status: "DRAFT",
        });
        createdOrUpdated.push(created);
      }
    }

    return {
      periodLabel,
      count: createdOrUpdated.length,
      statements: createdOrUpdated,
    };
  },

  async updateStatementStatus(id: string, status: BillingStatus, notes?: string | null) {
    const existing = await billingRepository.findById(id);
    if (!existing) {
      throw new AppError("Billing statement not found.", 404, "NOT_FOUND");
    }

    return billingRepository.update(id, {
      status,
      ...(notes !== undefined ? { notes } : {}),
      paidAt: status === "PAID" ? new Date() : null,
    });
  },

  async exportCsv(filter: BillingFilter = {}): Promise<string> {
    const statements = await billingRepository.findAll(filter);

    const headers = [
      "Statement ID",
      "Period",
      "Project",
      "Client",
      "Plan Name",
      "Billing Model",
      "Currency",
      "Usage Total",
      "Base Amount",
      "Usage Amount",
      "Overage Amount",
      "Total Amount",
      "Status",
      "Issued At",
      "Paid At",
    ];

    const rows = statements.map((s) => [
      s.id,
      s.periodLabel,
      s.project.name,
      s.subscription.clientName,
      s.subscription.planName,
      s.subscription.billingModel,
      s.currency,
      s.usageTotal,
      s.baseAmount,
      s.usageAmount,
      s.overageAmount,
      s.totalAmount,
      s.status,
      s.issuedAt.toISOString(),
      s.paidAt ? s.paidAt.toISOString() : "",
    ]);

    const csvLines = [
      headers.map(escapeCsvValue).join(","),
      ...rows.map((row) => row.map(escapeCsvValue).join(",")),
    ];

    return csvLines.join("\r\n");
  },
};
