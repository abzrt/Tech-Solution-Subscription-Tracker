import { NextRequest, NextResponse } from "next/server";
import { billingService } from "@/services/billingService";
import { handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") ?? undefined;
    const periodLabel = searchParams.get("periodLabel") ?? undefined;
    const projectId = searchParams.get("projectId") ?? undefined;

    const csv = await billingService.exportCsv({ status, periodLabel, projectId });
    const filename = `tech-solution-billing-${periodLabel || "all"}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
