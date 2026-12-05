import { NextRequest } from "next/server";
import { healthMonitorService } from "@/services/healthMonitorService";
import { healthCheckRequestSchema } from "@/lib/validators";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
    const parsed = healthCheckRequestSchema.parse(rawBody);
    const result = await healthMonitorService.runChecks(parsed.projectId);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
