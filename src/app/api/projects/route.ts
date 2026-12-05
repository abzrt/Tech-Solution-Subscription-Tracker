import crypto from "crypto";
import { NextRequest } from "next/server";
import { projectRepository } from "@/repositories/projectRepository";
import { createProjectSchema } from "@/lib/validators";
import { slugify } from "@/lib/formatters";
import { ok, created, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const language = searchParams.get("language") ?? undefined;

    const [projects, languages] = await Promise.all([
      projectRepository.findAll({ search, status, language }),
      projectRepository.getDistinctLanguages(),
    ]);

    return ok({ projects, languages });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createProjectSchema.parse(body);

    const baseSlug = parsed.slug || slugify(parsed.name) || `project-${Date.now()}`;
    const existing = await projectRepository.findBySlug(baseSlug);
    const slug = existing
      ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
      : baseSlug;

    const project = await projectRepository.create({
      name: parsed.name,
      slug,
      description: parsed.description ?? null,
      clientName: parsed.clientName ?? null,
      repoOwner: parsed.repoOwner ?? null,
      repoName: parsed.repoName ?? null,
      repoUrl: parsed.repoUrl ?? null,
      isPrivate: parsed.isPrivate ?? false,
      defaultBranch: parsed.defaultBranch ?? "main",
      language: parsed.language ?? null,
      productionUrl: parsed.productionUrl ?? null,
      status: parsed.status ?? "ACTIVE",
      ingestApiKey: `ts_${crypto.randomBytes(16).toString("hex")}`,
    });

    return created(project);
  } catch (err) {
    return handleApiError(err);
  }
}
