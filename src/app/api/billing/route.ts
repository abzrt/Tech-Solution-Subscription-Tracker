import { NextRequest } from "next/server";
import { billingRepository } from "@/repositories/billingRepository";
import { settingsRepository } from "@/repositories/settingsRepository";
import { billingService } from "@/services/billingService";
import { summarizeRevenueByCurrency } from "@/services/feeCalculatorService";
import { generateBillingSchema } from "@/lib/validators";
import { ok, created, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") ?? undefined;
    const periodLabel = searchParams.get("periodLabel") ?? undefined;
    const projectId = searchParams.get("projectId") ?? undefined;

    const [statements, settings] = await Promise.all([
      billingRepository.findAll({ status, periodLabel, projectId }),
      settingsRepository.get(),
    ]);

    const summary = summarizeRevenueByCurrency(
      statements.map((s) => ({ amount: s.totalAmount, currency: s.currency })),
      settings.usdToIdrRate
    );

    const paidSummary = summarizeRevenueByCurrency(
      statements
        .filter((s) => s.status === "PAID")
        .map((s) => ({ amount: s.totalAmount, currency: s.currency })),
      settings.usdToIdrRate
    );

    return ok({
      statements,
      summary,
      paidSummary,
      settings: {
        defaultCurrency: settings.defaultCurrency,
        usdToIdrRate: settings.usdToIdrRate,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
    const parsed = generateBillingSchema.parse(rawBody);
    const result = await billingService.generateStatements({
      periodLabel: parsed.periodLabel,
      subscriptionId: parsed.subscriptionId,
    });
    return created(result);
  } catch (err) {
    return handleApiError(err);
  }
}
