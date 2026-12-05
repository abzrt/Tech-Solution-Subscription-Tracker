import { NextRequest } from "next/server";
import { subscriptionRepository } from "@/repositories/subscriptionRepository";
import { updateSubscriptionSchema } from "@/lib/validators";
import { ok, noContent, AppError, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateSubscriptionSchema.parse(body);

    const existing = await subscriptionRepository.findById(id);
    if (!existing) {
      throw new AppError("Subscription plan not found.", 404, "NOT_FOUND");
    }

    const updated = await subscriptionRepository.update(id, parsed);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await subscriptionRepository.findById(id);
    if (!existing) {
      throw new AppError("Subscription plan not found.", 404, "NOT_FOUND");
    }
    await subscriptionRepository.delete(id);
    return noContent();
  } catch (err) {
    return handleApiError(err);
  }
}
