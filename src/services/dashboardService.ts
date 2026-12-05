import { projectRepository } from "@/repositories/projectRepository";
import { healthCheckRepository } from "@/repositories/healthCheckRepository";
import { subscriptionRepository } from "@/repositories/subscriptionRepository";
import { billingRepository } from "@/repositories/billingRepository";
import { settingsRepository } from "@/repositories/settingsRepository";
import { calculateUptimeMetrics } from "@/services/healthMonitorService";
import {
  convertCurrency,
  summarizeRevenueByCurrency,
} from "@/services/feeCalculatorService";
import { getCurrentPeriodLabel } from "@/lib/formatters";

export const dashboardService = {
  async getOverview() {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const currentPeriod = getCurrentPeriodLabel();

    const [projects, logs24h, subscriptions, statements, recentAlerts, settings] =
      await Promise.all([
        projectRepository.findAll(),
        healthCheckRepository.findSince(since24h),
        subscriptionRepository.findAll(true),
        billingRepository.findAll(),
        healthCheckRepository.findLatestIssues(6),
        settingsRepository.get(),
      ]);

    const activeProjects = projects.filter((p) => p.status === "ACTIVE").length;
    const uptime24h = calculateUptimeMetrics(logs24h);

    // Current period statements for MRR estimate
    const currentStatements = statements.filter(
      (s) => s.periodLabel === currentPeriod
    );

    const revenueItems =
      currentStatements.length > 0
        ? currentStatements.map((s) => ({
            amount: s.totalAmount,
            currency: s.currency,
          }))
        : subscriptions.map((s) => ({
            amount: s.billingCycle === "YEARLY" ? s.baseFee / 12 : s.baseFee,
            currency: s.currency,
          }));

    const revenueSummary = summarizeRevenueByCurrency(
      revenueItems,
      settings.usdToIdrRate
    );

    // Count projects needing attention (latest health DOWN/DEGRADED or status MAINTENANCE)
    const attentionProjects = projects.filter((p) => {
      const latest = p.healthChecks[0];
      return (
        p.status === "MAINTENANCE" ||
        latest?.status === "DOWN" ||
        latest?.status === "DEGRADED"
      );
    });

    // Monthly revenue trend grouped by periodLabel (converted to defaultCurrency)
    const periodMap = new Map<
      string,
      { period: string; totalInDefault: number; paidInDefault: number }
    >();

    for (const st of statements) {
      const converted = convertCurrency(
        st.totalAmount,
        st.currency,
        settings.defaultCurrency,
        settings.usdToIdrRate
      );
      const entry = periodMap.get(st.periodLabel) ?? {
        period: st.periodLabel,
        totalInDefault: 0,
        paidInDefault: 0,
      };
      entry.totalInDefault += converted;
      if (st.status === "PAID") {
        entry.paidInDefault += converted;
      }
      periodMap.set(st.periodLabel, entry);
    }

    const revenueTrend = Array.from(periodMap.values())
      .sort((a, b) => a.period.localeCompare(b.period))
      .map((item) => ({
        period: item.period,
        billed:
          settings.defaultCurrency === "IDR"
            ? Math.round(item.totalInDefault)
            : Math.round(item.totalInDefault * 100) / 100,
        collected:
          settings.defaultCurrency === "IDR"
            ? Math.round(item.paidInDefault)
            : Math.round(item.paidInDefault * 100) / 100,
      }));

    // 24h latency series
    const hourMap = new Map<string, { time: string; sum: number; count: number }>();
    for (const log of logs24h) {
      const d = new Date(log.checkedAt);
      const key = `${String(d.getHours()).padStart(2, "0")}:00`;
      const bucket = hourMap.get(key) ?? { time: key, sum: 0, count: 0 };
      bucket.sum += log.responseTimeMs;
      bucket.count += 1;
      hourMap.set(key, bucket);
    }

    const latencyTrend = Array.from(hourMap.values()).map((b) => ({
      time: b.time,
      avgLatencyMs: Math.round(b.sum / b.count),
    }));

    // Top projects table combining health + current period billing
    const statementByProject = new Map<string, { amount: number; currency: string; status: string }>();
    for (const st of currentStatements) {
      statementByProject.set(st.projectId, {
        amount: st.totalAmount,
        currency: st.currency,
        status: st.status,
      });
    }

    const topProjects = projects.slice(0, 8).map((p) => {
      const latestHealth = p.healthChecks[0] ?? null;
      const currentBill = statementByProject.get(p.id) ?? null;
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        clientName: p.clientName,
        language: p.language,
        status: p.status,
        stars: p.stars,
        lastCommitAt: p.lastCommitAt,
        healthStatus: latestHealth?.status ?? "UNKNOWN",
        latencyMs: latestHealth?.responseTimeMs ?? null,
        currentBill,
      };
    });

    return {
      settings: {
        defaultCurrency: settings.defaultCurrency,
        usdToIdrRate: settings.usdToIdrRate,
        latencyThresholdMs: settings.latencyThresholdMs,
      },
      kpis: {
        totalProjects: projects.length,
        activeProjects,
        avgUptimePercent: uptime24h.uptimePercent,
        avgLatencyMs: uptime24h.avgLatencyMs,
        activeSubscriptions: subscriptions.length,
        attentionCount: attentionProjects.length,
        revenue: revenueSummary,
        currentPeriod,
      },
      revenueTrend,
      latencyTrend,
      recentAlerts,
      topProjects,
    };
  },
};
