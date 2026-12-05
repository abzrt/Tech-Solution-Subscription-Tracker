import { NextRequest } from "next/server";
import { settingsRepository } from "@/repositories/settingsRepository";
import { githubSyncService } from "@/services/githubSyncService";
import { updateSettingsSchema } from "@/lib/validators";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await settingsRepository.get();
    return ok({
      ...settings,
      githubTokenConfigured: githubSyncService.isTokenConfigured(),
      envGithubUsername: process.env.GITHUB_USERNAME || "",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.parse(body);
    const updated = await settingsRepository.update(parsed);

    return ok({
      ...updated,
      githubTokenConfigured: githubSyncService.isTokenConfigured(),
      envGithubUsername: process.env.GITHUB_USERNAME || "",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
