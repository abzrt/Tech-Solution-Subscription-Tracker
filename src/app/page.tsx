"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  FolderGit2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  LatencyTrendChart,
  RevenueTrendChart,
} from "@/components/DashboardCharts";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import {
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
} from "@/lib/formatters";

interface DashboardData {
  settings: {
    defaultCurrency: string;
    usdToIdrRate: number;
    latencyThresholdMs: number;
  };
  kpis: {
    totalProjects: number;
    activeProjects: number;
    avgUptimePercent: number;
    avgLatencyMs: number;
    activeSubscriptions: number;
    attentionCount: number;
    currentPeriod: string;
    revenue: {
      totalIdr: number;
      totalUsd: number;
      combinedInIdr: number;
      combinedInUsd: number;
    };
  };
  revenueTrend: Array<{ period: string; billed: number; collected: number }>;
  latencyTrend: Array<{ time: string; avgLatencyMs: number }>;
  recentAlerts: Array<{
    id: string;
    status: string;
    httpStatusCode: number | null;
    responseTimeMs: number;
    errorMessage: string | null;
    checkedAt: string;
    project: { id: string; name: string; slug: string };
  }>;
  topProjects: Array<{
    id: string;
    name: string;
    slug: string;
    clientName: string | null;
    language: string | null;
    status: string;
    stars: number;
    lastCommitAt: string | null;
    healthStatus: string;
    latencyMs: number | null;
    currentBill: { amount: number; currency: string; status: string } | null;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load dashboard");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Overview Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time health, GitHub portfolio, and subscription fee performance.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading && <LoadingState message="Loading dashboard metrics..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadDashboard} />}

      {!loading && !error && data && (
        <>
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Active Projects
                </p>
                <FolderGit2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-3xl font-bold text-white">
                {data.kpis.activeProjects}
                <span className="ml-1.5 text-sm font-normal text-slate-400">
                  / {data.kpis.totalProjects} total
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {data.kpis.activeSubscriptions} active billing plans
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Avg Uptime (24h)
                </p>
                <Activity className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-3xl font-bold text-emerald-400">
                {data.kpis.avgUptimePercent.toFixed(2)}%
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Avg response latency: {data.kpis.avgLatencyMs} ms
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Est. Monthly Fees ({data.kpis.currentPeriod})
                </p>
                <Wallet className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-2xl font-bold text-white">
                {data.settings.defaultCurrency === "USD"
                  ? formatCurrency(data.kpis.revenue.combinedInUsd, "USD")
                  : formatCurrency(data.kpis.revenue.combinedInIdr, "IDR")}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {formatCurrency(data.kpis.revenue.totalIdr, "IDR")} +{" "}
                {formatCurrency(data.kpis.revenue.totalUsd, "USD")}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Attention Needed
                </p>
                <AlertTriangle
                  className={`h-4 w-4 ${
                    data.kpis.attentionCount > 0 ? "text-amber-400" : "text-emerald-400"
                  }`}
                />
              </div>
              <p
                className={`mt-3 text-3xl font-bold ${
                  data.kpis.attentionCount > 0 ? "text-amber-400" : "text-emerald-400"
                }`}
              >
                {data.kpis.attentionCount}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Degraded, down, or in maintenance
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Monthly Revenue ({data.settings.defaultCurrency})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Total billed vs. collected across billing periods
                  </p>
                </div>
                <Link
                  href="/billing"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Billing <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <RevenueTrendChart
                data={data.revenueTrend}
                currency={data.settings.defaultCurrency}
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Response Latency (24h)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Average endpoint latency across monitored projects
                  </p>
                </div>
                <Link
                  href="/monitoring"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Monitor <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <LatencyTrendChart data={data.latencyTrend} />
            </div>
          </div>

          {/* Projects & Recent Alerts */}
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Tracked Projects
                </h2>
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data.topProjects.length === 0 ? (
                <EmptyState
                  title="No projects tracked yet"
                  description="Add a project manually or sync from GitHub to get started."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                      <tr>
                        <th className="pb-3 pr-4">Project</th>
                        <th className="pb-3 pr-4">Health</th>
                        <th className="pb-3 pr-4">Latency</th>
                        <th className="pb-3 pr-4">Current Period Fee</th>
                        <th className="pb-3 text-right">Last Push</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {data.topProjects.map((project) => (
                        <tr key={project.id} className="hover:bg-slate-800/30">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-white">{project.name}</p>
                            <p className="text-xs text-slate-400">
                              {project.clientName || project.slug}
                            </p>
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge value={project.healthStatus} />
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                            {project.latencyMs !== null ? `${project.latencyMs} ms` : "—"}
                          </td>
                          <td className="py-3 pr-4">
                            {project.currentBill ? (
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-white">
                                  {formatCurrency(
                                    project.currentBill.amount,
                                    project.currentBill.currency
                                  )}
                                </span>
                                <StatusBadge value={project.currentBill.status} />
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">Unbilled</span>
                            )}
                          </td>
                          <td className="py-3 text-right text-xs text-slate-400">
                            {formatRelativeTime(project.lastCommitAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Recent Health Alerts
                </h2>
                <Link
                  href="/monitoring"
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Logs
                </Link>
              </div>
              {data.recentAlerts.length === 0 ? (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-center text-sm text-emerald-300">
                  All monitored services are healthy.
                </div>
              ) : (
                <ul className="space-y-3">
                  {data.recentAlerts.map((alert) => (
                    <li
                      key={alert.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-white">
                          {alert.project.name}
                        </p>
                        <StatusBadge value={alert.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {alert.errorMessage || `Latency ${alert.responseTimeMs}ms`}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        {formatDateTime(alert.checkedAt)} · {alert.responseTimeMs}ms
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
