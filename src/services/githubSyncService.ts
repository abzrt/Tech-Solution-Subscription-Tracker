import crypto from "crypto";
import { projectRepository } from "@/repositories/projectRepository";
import { settingsRepository } from "@/repositories/settingsRepository";
import { AppError } from "@/lib/apiResponse";
import { slugify } from "@/lib/formatters";

interface GitHubRepoPayload {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  open_issues_count: number;
  pushed_at: string | null;
  owner: {
    login: string;
  };
}

export interface GitHubSyncResult {
  mode: "AUTHENTICATED" | "PUBLIC_USER";
  source: string;
  syncedCount: number;
  createdCount: number;
  updatedCount: number;
}

export const githubSyncService = {
  isTokenConfigured(): boolean {
    return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim().length > 0);
  },

  async syncRepositories(overrideUsername?: string): Promise<GitHubSyncResult> {
    const token = process.env.GITHUB_TOKEN?.trim() || "";
    const settings = await settingsRepository.get();
    const targetUsername =
      overrideUsername?.trim() ||
      settings.githubUsername?.trim() ||
      process.env.GITHUB_USERNAME?.trim() ||
      "";

    if (!token && !targetUsername) {
      throw new AppError(
        "GitHub sync is not configured. Set GITHUB_TOKEN in .env for private/public repos, or configure a GitHub Username in Settings to sync public repositories.",
        400,
        "GITHUB_NOT_CONFIGURED"
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "TECH-Solution-Subscription-Tracker",
      "X-GitHub-Api-Version": "2022-11-28",
    };

    let endpoint: string;
    let mode: "AUTHENTICATED" | "PUBLIC_USER";
    let source: string;

    if (token) {
      headers.Authorization = `Bearer ${token}`;
      endpoint = "https://api.github.com/user/repos?per_page=50&sort=updated&affiliation=owner,collaborator,organization_member";
      mode = "AUTHENTICATED";
      source = "Authenticated GitHub Account";
    } else {
      endpoint = `https://api.github.com/users/${encodeURIComponent(targetUsername)}/repos?per_page=50&sort=updated`;
      mode = "PUBLIC_USER";
      source = `@${targetUsername}`;
    }

    let response: Response;
    try {
      response = await fetch(endpoint, { headers, cache: "no-store" });
    } catch {
      throw new AppError(
        "Unable to reach GitHub API. Please check your internet connection and try again.",
        502,
        "GITHUB_NETWORK_ERROR"
      );
    }

    if (response.status === 401) {
      throw new AppError(
        "GitHub authentication failed (401). Please verify your GITHUB_TOKEN in .env.",
        401,
        "GITHUB_UNAUTHORIZED"
      );
    }

    if (response.status === 403) {
      throw new AppError(
        "GitHub API rate limit exceeded or access forbidden (403). Configure a GITHUB_TOKEN in .env for higher limits.",
        403,
        "GITHUB_FORBIDDEN"
      );
    }

    if (response.status === 404) {
      throw new AppError(
        `GitHub user "${targetUsername}" was not found. Update your GitHub username in Settings.`,
        404,
        "GITHUB_USER_NOT_FOUND"
      );
    }

    if (!response.ok) {
      throw new AppError(
        `GitHub API returned an unexpected error (HTTP ${response.status}).`,
        502,
        "GITHUB_API_ERROR"
      );
    }

    const repos = (await response.json()) as GitHubRepoPayload[];
    let createdCount = 0;
    let updatedCount = 0;

    for (const repo of repos) {
      const owner = repo.owner?.login || targetUsername || "github";
      const existingByRepo = await projectRepository.findByRepo(owner, repo.name);
      const baseSlug = slugify(repo.name) || `repo-${Date.now()}`;
      const existingBySlug = existingByRepo
        ? null
        : await projectRepository.findBySlug(baseSlug);
      const existing = existingByRepo ?? existingBySlug;

      const repoFields = {
        repoOwner: owner,
        repoName: repo.name,
        repoUrl: repo.html_url,
        isPrivate: Boolean(repo.private),
        defaultBranch: repo.default_branch || "main",
        language: repo.language || null,
        stars: repo.stargazers_count ?? 0,
        openIssues: repo.open_issues_count ?? 0,
        lastCommitAt: repo.pushed_at ? new Date(repo.pushed_at) : null,
      };

      if (existing) {
        await projectRepository.update(existing.id, {
          ...repoFields,
          description: existing.description || repo.description || null,
        });
        updatedCount++;
      } else {
        const uniqueSlug = (await projectRepository.findBySlug(baseSlug))
          ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
          : baseSlug;

        await projectRepository.create({
          name: repo.name,
          slug: uniqueSlug,
          description: repo.description || null,
          status: "ACTIVE",
          ingestApiKey: `ts_${crypto.randomBytes(16).toString("hex")}`,
          ...repoFields,
        });
        createdCount++;
      }
    }

    return {
      mode,
      source,
      syncedCount: createdCount + updatedCount,
      createdCount,
      updatedCount,
    };
  },
};
