import { NextRequest } from "next/server";
import { healthMonitorService } from "@/services/healthMonitorService";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range");
    const range =
      rangeParam === "7d" || rangeParam === "30d" ? rangeParam : "24h";
    const projectId = searchParams.get("projectId") || undefined;

    const overview = await healthMonitorService.getOverview(range, projectId);
    return ok(overview);
  } catch (err) {
    return handleApiError(err);
  }
}
