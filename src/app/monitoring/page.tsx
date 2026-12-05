"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Play,
  RefreshCw,
  Terminal,
  Zap,
} from "lucide-react";
import { LatencyTrendChart } from "@/components/DashboardCharts";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { formatDateTime, formatNumber } from "@/lib/formatters";

interface MonitoringData {
  range: "24h" | "7d" | "30d";
  latencyThresholdMs: number;
  summary: {
    uptimePercent: number;
    avgLatencyMs: number;
    totalChecks: number;
    upCount: number;
    degradedCount: number;
    downCount: number;
  };
  latencySeries: Array<{ time: string; avgLatencyMs: number; incidents: number }>;
  projectSummaries: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    productionUrl: string | null;
    ingestApiKey: string;
    uptimePercent: number;
    avgLatencyMs: number;
    totalChecks: number;
    latestHealth: {
      status: string;
      httpStatusCode: number | null;
      responseTimeMs: number;
      errorMessage: string | null;
      checkedAt: string;
    } | null;
  }>;
  recentLogs: Array<{
    id: string;
    status: string;
    httpStatusCode: number | null;
    responseTimeMs: number;
    errorMessage: string | null;
    checkedAt: string;
    project: { id: string; name: string; slug: string };
  }>;
  recentUsage: Array<{
    id: string;
    metricType: string;
    quantity: number;
    recordedAt: string;
    project: { id: string; name: string; slug: string };
  }>;
}

export default function MonitoringPage() {
  const [range, setRange] = useState<"24h" | "7d" | "30d">("24h");
  const [data, setData] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkingAll, setCheckingAll] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedSnippetProjectId, setSelectedSnippetProjectId] = useState<string>("");
  const [snippetTab, setSnippetTab] = useState<"curl" | "fetch">("curl");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const loadMonitoring = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/monitoring?range=${range}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load monitoring data");
      }
      setData(json.data);
      if (
        !selectedSnippetProjectId &&
        json.data.projectSummaries &&
        json.data.projectSummaries.length > 0
      ) {
        setSelectedSnippetProjectId(json.data.projectSummaries[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, [range, selectedSnippetProjectId]);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  const runHealthCheck = async (projectId?: string) => {
    setFeedback(null);
    if (projectId) setCheckingId(projectId);
    else setCheckingAll(true);

    try {
      const res = await fetch("/api/monitoring/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(projectId ? { projectId } : {}),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Health check failed");
      }
      setFeedback(`Completed ${json.data.checkedCount} health check(s).`);
      await loadMonitoring();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Health check failed");
    } finally {
      setCheckingAll(false);
      setCheckingId(null);
    }
  };

  const selectedProject =
    data?.projectSummaries.find((p) => p.id === selectedSnippetProjectId) ??
    data?.projectSummaries[0] ??
    null;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const curlSnippet = selectedProject
    ? `curl -X POST ${origin}/api/ingest \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${selectedProject.ingestApiKey}" \\
  -d '{"metricType":"API_CALLS","quantity":1250,"metadata":{"env":"production"}}'`
    : "";

  const fetchSnippet = selectedProject
    ? `await fetch("${origin}/api/ingest", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "${selectedProject.ingestApiKey}",
  },
  body: JSON.stringify({
    metricType: "API_CALLS",
    quantity: 1250,
    metadata: { env: "production" },
  }),
});`
    : "";

  const activeSnippet = snippetTab === "curl" ? curlSnippet : fetchSnippet;

  const copyText = async (text: string, type: "key" | "snippet") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "key") {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 1800);
      } else {
        setCopiedSnippet(true);
        setTimeout(() => setCopiedSnippet(false), 1800);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Performance Monitor
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Endpoint uptime checks, response latency tracking, and usage telemetry ingestion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-1"
            role="group"
            aria-label="Time window"
          >
            {(["24h", "7d", "30d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  range === r
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => runHealthCheck()}
            disabled={checkingAll}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Play className={`h-4 w-4 ${checkingAll ? "animate-pulse" : ""}`} />
            {checkingAll ? "Checking All..." : "Run All Checks"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-4 py-3 text-sm text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {loading && <LoadingState message="Loading monitoring metrics..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadMonitoring} />}

      {!loading && !error && data && (
        <>
          {/* Summary Stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Uptime ({range})
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                {data.summary.uptimePercent.toFixed(2)}%
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {data.summary.totalChecks} checks recorded
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Avg Latency
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {data.summary.avgLatencyMs} ms
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Alert threshold: {data.latencyThresholdMs} ms
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Healthy / Degraded
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {data.summary.upCount}{" "}
                <span className="text-sm font-normal text-amber-400">
                  / {data.summary.degradedCount} degraded
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-400">Served HTTP responses</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Downtime Events
              </p>
              <p
                className={`mt-2 text-2xl font-bold ${
                  data.summary.downCount > 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {data.summary.downCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">5xx / 404 / timeouts</p>
            </div>
          </div>

          {/* Latency Chart */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  Latency Trend ({range})
                </h2>
              </div>
              <button
                type="button"
                onClick={loadMonitoring}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
            <LatencyTrendChart data={data.latencySeries} />
          </div>

          {/* Per-Project Health Checks */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-4 text-base font-semibold text-white">
              Monitored Endpoints
            </h2>
            {data.projectSummaries.length === 0 ? (
              <EmptyState
                title="No projects available"
                description="Create a project with a Production URL to monitor its uptime."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4">Endpoint</th>
                      <th className="pb-3 pr-4">Latest</th>
                      <th className="pb-3 pr-4">Uptime ({range})</th>
                      <th className="pb-3 pr-4">Avg Latency</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {data.projectSummaries.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-4 font-medium text-white">{p.name}</td>
                        <td className="max-w-xs truncate py-3 pr-4 font-mono text-xs text-slate-400">
                          {p.productionUrl || "Not configured"}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge value={p.latestHealth?.status || "UNKNOWN"} />
                        </td>
                        <td className="py-3 pr-4 font-medium text-emerald-300">
                          {p.uptimePercent.toFixed(2)}%
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                          {p.avgLatencyMs} ms
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            disabled={!p.productionUrl || checkingId === p.id}
                            onClick={() => runHealthCheck(p.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            {checkingId === p.id ? "Pinging..." : "Ping Now"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Telemetry Ingestion Snippet + Recent Usage */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  Telemetry Ingestion API (POST /api/ingest)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Push usage metrics (API calls, active users, transactions) from your production apps.
              </p>

              {selectedProject && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex-1">
                      <label
                        htmlFor="snippet-project"
                        className="block text-xs font-medium text-slate-400"
                      >
                        Select Project
                      </label>
                      <select
                        id="snippet-project"
                        value={selectedProject.id}
                        onChange={(e) => setSelectedSnippetProjectId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                      >
                        {data.projectSummaries.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-end gap-1 pt-4">
                      {(["curl", "fetch"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setSnippetTab(tab)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                            snippetTab === tab
                              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30"
                              : "bg-slate-950 text-slate-400 hover:text-white"
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
                    <div className="min-w-0">
                      <span className="text-[11px] uppercase text-slate-500">
                        x-api-key
                      </span>
                      <p className="truncate font-mono text-xs text-emerald-300">
                        {selectedProject.ingestApiKey}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(selectedProject.ingestApiKey, "key")}
                      className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Key
                        </>
                      )}
                    </button>
                  </div>

                  <div className="relative">
                    <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-200">
                      <code>{activeSnippet}</code>
                    </pre>
                    <button
                      type="button"
                      onClick={() => copyText(activeSnippet, "snippet")}
                      className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                    >
                      {copiedSnippet ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Recent Health Check Logs */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 text-base font-semibold text-white">
                Recent Health Logs &amp; Usage Events
              </h2>
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {data.recentLogs.slice(0, 15).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">
                        {log.project.name}
                      </p>
                      <p className="truncate text-slate-400">
                        {log.errorMessage || `HTTP ${log.httpStatusCode ?? "—"}`} ·{" "}
                        {formatDateTime(log.checkedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-slate-300">
                        {log.responseTimeMs}ms
                      </span>
                      <StatusBadge value={log.status} />
                    </div>
                  </div>
                ))}

                {data.recentUsage.slice(0, 5).map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-cyan-500/20 bg-cyan-950/15 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-cyan-200">
                        {u.project.name} · {u.metricType}
                      </p>
                      <p className="text-slate-400">{formatDateTime(u.recordedAt)}</p>
                    </div>
                    <span className="font-mono font-semibold text-cyan-300">
                      +{formatNumber(u.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
