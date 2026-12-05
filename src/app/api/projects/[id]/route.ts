import { NextRequest } from "next/server";
import { projectRepository } from "@/repositories/projectRepository";
import { updateProjectSchema } from "@/lib/validators";
import { ok, noContent, AppError, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new AppError("Project not found.", 404, "NOT_FOUND");
    }
    return ok(project);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateProjectSchema.parse(body);

    const existing = await projectRepository.findById(id);
    if (!existing) {
      throw new AppError("Project not found.", 404, "NOT_FOUND");
    }

    const updated = await projectRepository.update(id, {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.description !== undefined ? { description: parsed.description } : {}),
      ...(parsed.clientName !== undefined ? { clientName: parsed.clientName } : {}),
      ...(parsed.repoOwner !== undefined ? { repoOwner: parsed.repoOwner } : {}),
      ...(parsed.repoName !== undefined ? { repoName: parsed.repoName } : {}),
      ...(parsed.repoUrl !== undefined ? { repoUrl: parsed.repoUrl } : {}),
      ...(parsed.defaultBranch !== undefined ? { defaultBranch: parsed.defaultBranch } : {}),
      ...(parsed.language !== undefined ? { language: parsed.language } : {}),
      ...(parsed.productionUrl !== undefined ? { productionUrl: parsed.productionUrl } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    });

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
    const existing = await projectRepository.findById(id);
    if (!existing) {
      throw new AppError("Project not found.", 404, "NOT_FOUND");
    }
    await projectRepository.delete(id);
    return noContent();
  } catch (err) {
    return handleApiError(err);
  }
}
