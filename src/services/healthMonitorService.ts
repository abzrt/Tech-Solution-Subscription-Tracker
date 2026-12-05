import { projectRepository } from "@/repositories/projectRepository";
import { healthCheckRepository } from "@/repositories/healthCheckRepository";
import { usageMetricRepository } from "@/repositories/usageMetricRepository";
import { settingsRepository } from "@/repositories/settingsRepository";
import { AppError } from "@/lib/apiResponse";

export interface UptimeMetrics {
  uptimePercent: number;
  avgLatencyMs: number;
  totalChecks: number;
  upCount: number;
  degradedCount: number;
  downCount: number;
}

export function calculateUptimeMetrics(
  logs: Array<{ status: string; responseTimeMs: number }>
): UptimeMetrics {
  if (logs.length === 0) {
    return {
      uptimePercent: 100,
      avgLatencyMs: 0,
      totalChecks: 0,
      upCount: 0,
      degradedCount: 0,
      downCount: 0,
    };
  }

  let upCount = 0;
  let degradedCount = 0;
  let downCount = 0;
  let totalLatency = 0;

  for (const log of logs) {
    totalLatency += Math.max(0, log.responseTimeMs);
    if (log.status === "UP") upCount++;
    else if (log.status === "DEGRADED") degradedCount++;
    else downCount++;
  }

  // UP and DEGRADED both served traffic; DOWN is downtime
  const availableCount = upCount + degradedCount;
  const uptimePercent = Math.round((availableCount / logs.length) * 10000) / 100;
  const avgLatencyMs = Math.round(totalLatency / logs.length);

  return {
    uptimePercent,
    avgLatencyMs,
    totalChecks: logs.length,
    upCount,
    degradedCount,
    downCount,
  };
}

export interface PingResult {
  status: "UP" | "DEGRADED" | "DOWN";
  httpStatusCode: number | null;
  responseTimeMs: number;
  errorMessage: string | null;
}

export async function pingUrl(
  url: string,
  latencyThresholdMs: number = 800,
  timeoutMs: number = 8000
): Promise<PingResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "TECH-Solution-HealthMonitor/1.0",
      },
    });

    const responseTimeMs = Math.max(1, Date.now() - start);
    const httpStatusCode = response.status;

    if (httpStatusCode >= 500 || httpStatusCode === 404) {
      return {
        status: "DOWN",
        httpStatusCode,
        responseTimeMs,
        errorMessage: `HTTP ${httpStatusCode} ${response.statusText || "Error"}`,
      };
    }

    if (httpStatusCode >= 400 || responseTimeMs > latencyThresholdMs) {
      return {
        status: "DEGRADED",
        httpStatusCode,
        responseTimeMs,
        errorMessage:
          httpStatusCode >= 400
            ? `HTTP ${httpStatusCode} ${response.statusText || "Client Error"}`
            : `Latency ${responseTimeMs}ms exceeded ${latencyThresholdMs}ms threshold`,
      };
    }

    return {
      status: "UP",
      httpStatusCode,
      responseTimeMs,
      errorMessage: null,
    };
  } catch (err) {
    const responseTimeMs = Math.max(1, Date.now() - start);
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      status: "DOWN",
      httpStatusCode: null,
      responseTimeMs,
      errorMessage: isAbort
        ? `Request timed out after ${timeoutMs}ms`
        : err instanceof Error
          ? err.message
          : "Network request failed",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export const healthMonitorService = {
  async runChecks(projectId?: string) {
    const settings = await settingsRepository.get();
    const projects = await projectRepository.findWithProductionUrl(projectId);

    if (projectId && projects.length === 0) {
      const existing = await projectRepository.findById(projectId);
      if (!existing) {
        throw new AppError("Project not found.", 404, "NOT_FOUND");
      }
      throw new AppError(
        `Project "${existing.name}" does not have a Production URL configured.`,
        400,
        "MISSING_PRODUCTION_URL"
      );
    }

    const results = await Promise.all(
      projects.map(async (project) => {
        const ping = await pingUrl(
          project.productionUrl!,
          settings.latencyThresholdMs
        );
        return healthCheckRepository.create({
          projectId: project.id,
          status: ping.status,
          httpStatusCode: ping.httpStatusCode,
          responseTimeMs: ping.responseTimeMs,
          errorMessage: ping.errorMessage,
        });
      })
    );

    return {
      checkedCount: results.length,
      results,
    };
  },

  async getOverview(range: "24h" | "7d" | "30d" = "24h", projectId?: string) {
    const hoursMap: Record<string, number> = {
      "24h": 24,
      "7d": 24 * 7,
      "30d": 24 * 30,
    };
    const hours = hoursMap[range] ?? 24;
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const [logs, projects, recentUsage, settings] = await Promise.all([
      healthCheckRepository.findSince(since, projectId),
      projectRepository.findAll(),
      usageMetricRepository.findRecent({ projectId, limit: 25 }),
      settingsRepository.get(),
    ]);

    const overallMetrics = calculateUptimeMetrics(logs);

    // Group latency by time bucket for Recharts
    const bucketMap = new Map<
      string,
      { label: string; totalLatency: number; count: number; downCount: number }
    >();

    for (const log of logs) {
      const d = new Date(log.checkedAt);
      const bucketKey =
        range === "24h"
          ? `${String(d.getHours()).padStart(2, "0")}:00`
          : `${d.getMonth() + 1}/${d.getDate()}`;
      const existing = bucketMap.get(bucketKey) ?? {
        label: bucketKey,
        totalLatency: 0,
        count: 0,
        downCount: 0,
      };
      existing.totalLatency += log.responseTimeMs;
      existing.count += 1;
      if (log.status === "DOWN") existing.downCount += 1;
      bucketMap.set(bucketKey, existing);
    }

    const latencySeries = Array.from(bucketMap.values()).map((b) => ({
      time: b.label,
      avgLatencyMs: Math.round(b.totalLatency / b.count),
      incidents: b.downCount,
    }));

    // Per-project uptime summary
    const logsByProject = new Map<string, typeof logs>();
    for (const log of logs) {
      const list = logsByProject.get(log.projectId) ?? [];
      list.push(log);
      logsByProject.set(log.projectId, list);
    }

    const projectSummaries = projects.map((p) => {
      const pLogs = logsByProject.get(p.id) ?? [];
      const metrics = calculateUptimeMetrics(pLogs);
      const latest = p.healthChecks[0] ?? null;
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        status: p.status,
        productionUrl: p.productionUrl,
        ingestApiKey: p.ingestApiKey,
        latestHealth: latest
          ? {
              status: latest.status,
              httpStatusCode: latest.httpStatusCode,
              responseTimeMs: latest.responseTimeMs,
              errorMessage: latest.errorMessage,
              checkedAt: latest.checkedAt,
            }
          : null,
        ...metrics,
      };
    });

    const recentLogs = [...logs].reverse().slice(0, 60);

    return {
      range,
      latencyThresholdMs: settings.latencyThresholdMs,
      summary: overallMetrics,
      latencySeries,
      projectSummaries,
      recentLogs,
      recentUsage,
    };
  },
};
