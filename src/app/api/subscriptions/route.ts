import { NextRequest } from "next/server";
import { subscriptionRepository } from "@/repositories/subscriptionRepository";
import { projectRepository } from "@/repositories/projectRepository";
import { createSubscriptionSchema } from "@/lib/validators";
import { ok, created, AppError, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";
    const subscriptions = await subscriptionRepository.findAll(activeOnly);
    return ok({ subscriptions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createSubscriptionSchema.parse(body);

    const project = await projectRepository.findById(parsed.projectId);
    if (!project) {
      throw new AppError("Selected project does not exist.", 404, "NOT_FOUND");
    }

    const subscription = await subscriptionRepository.create({
      projectId: parsed.projectId,
      planName: parsed.planName,
      clientName: parsed.clientName,
      billingModel: parsed.billingModel,
      billingCycle: parsed.billingCycle,
      currency: parsed.currency,
      baseFee: parsed.baseFee,
      unitRate: parsed.unitRate,
      includedUnits: parsed.includedUnits,
      overageRate: parsed.overageRate,
      metricType: parsed.metricType,
      isActive: parsed.isActive,
    });

    return created(subscription);
  } catch (err) {
    return handleApiError(err);
  }
}
