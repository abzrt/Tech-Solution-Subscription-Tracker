import { NextRequest } from "next/server";
import { projectRepository } from "@/repositories/projectRepository";
import { usageMetricRepository } from "@/repositories/usageMetricRepository";
import { ingestMetricSchema } from "@/lib/validators";
import { created, AppError, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const apiKey = request.headers.get("x-api-key")?.trim();
    if (!apiKey) {
      throw new AppError(
        "Missing x-api-key header. Authenticate with your project's ingest API key.",
        401,
        "UNAUTHORIZED"
      );
    }

    const project = await projectRepository.findByApiKey(apiKey);
    if (!project) {
      throw new AppError("Invalid API key.", 401, "INVALID_API_KEY");
    }

    const body = await request.json();
    const parsed = ingestMetricSchema.parse(body);

    const record = await usageMetricRepository.create({
      projectId: project.id,
      metricType: parsed.metricType,
      quantity: parsed.quantity,
      metadata: parsed.metadata ? JSON.stringify(parsed.metadata) : null,
      recordedAt: parsed.recordedAt ? new Date(parsed.recordedAt) : new Date(),
    });

    return created({
      id: record.id,
      projectId: record.projectId,
      projectName: record.project.name,
      metricType: record.metricType,
      quantity: record.quantity,
      recordedAt: record.recordedAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
