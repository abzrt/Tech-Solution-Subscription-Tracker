import { NextRequest } from "next/server";
import { billingService } from "@/services/billingService";
import { updateBillingStatusSchema } from "@/lib/validators";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateBillingStatusSchema.parse(body);

    const updated = await billingService.updateStatementStatus(
      id,
      parsed.status,
      parsed.notes
    );
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
