import { dashboardService } from "@/services/dashboardService";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const overview = await dashboardService.getOverview();
    return ok(overview);
  } catch (err) {
    return handleApiError(err);
  }
}
