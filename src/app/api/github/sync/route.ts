import { NextRequest } from "next/server";
import { githubSyncService } from "@/services/githubSyncService";
import { githubSyncSchema } from "@/lib/validators";
import { ok, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
    const parsed = githubSyncSchema.parse(rawBody);
    const result = await githubSyncService.syncRepositories(parsed.username);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
