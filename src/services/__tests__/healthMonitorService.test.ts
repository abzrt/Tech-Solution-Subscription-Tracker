import { describe, it, expect } from "vitest";
import { calculateUptimeMetrics } from "@/services/healthMonitorService";

describe("healthMonitorService.calculateUptimeMetrics", () => {
  it("returns 100% uptime and 0 latency for empty log list", () => {
    const metrics = calculateUptimeMetrics([]);
    expect(metrics).toEqual({
      uptimePercent: 100,
      avgLatencyMs: 0,
      totalChecks: 0,
      upCount: 0,
      degradedCount: 0,
      downCount: 0,
    });
  });

  it("computes uptime percentage and average latency for mixed statuses", () => {
    const metrics = calculateUptimeMetrics([
      { status: "UP", responseTimeMs: 120 },
      { status: "UP", responseTimeMs: 180 },
      { status: "DEGRADED", responseTimeMs: 900 },
      { status: "DOWN", responseTimeMs: 2000 },
    ]);

    expect(metrics.totalChecks).toBe(4);
    expect(metrics.upCount).toBe(2);
    expect(metrics.degradedCount).toBe(1);
    expect(metrics.downCount).toBe(1);
    // 3 of 4 served traffic (UP + DEGRADED)
    expect(metrics.uptimePercent).toBe(75);
    expect(metrics.avgLatencyMs).toBe(800);
  });

  it("returns 100% when all checks are UP", () => {
    const metrics = calculateUptimeMetrics([
      { status: "UP", responseTimeMs: 100 },
      { status: "UP", responseTimeMs: 150 },
    ]);

    expect(metrics.uptimePercent).toBe(100);
    expect(metrics.avgLatencyMs).toBe(125);
  });
});
