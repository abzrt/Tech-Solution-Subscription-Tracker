"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Save,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { CURRENCIES } from "@/lib/validators";

interface SettingsData {
  githubUsername: string;
  defaultCurrency: string;
  usdToIdrRate: number;
  latencyThresholdMs: number;
  githubTokenConfigured: boolean;
  envGithubUsername: string;
}

export default function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [githubUsername, setGithubUsername] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("IDR");
  const [usdToIdrRate, setUsdToIdrRate] = useState("16200");
  const [latencyThresholdMs, setLatencyThresholdMs] = useState("800");

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load settings");
      }
      const s: SettingsData = json.data;
      setData(s);
      setGithubUsername(s.githubUsername || "");
      setDefaultCurrency(s.defaultCurrency || "IDR");
      setUsdToIdrRate(String(s.usdToIdrRate ?? 16200));
      setLatencyThresholdMs(String(s.latencyThresholdMs ?? 800));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          githubUsername,
          defaultCurrency,
          usdToIdrRate: Number(usdToIdrRate),
          latencyThresholdMs: Number(latencyThresholdMs),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to save settings");
      }
      setData(json.data);
      setBanner({ type: "success", text: "Settings saved successfully." });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure GitHub sync preferences, currency conversion, and monitoring thresholds.
        </p>
      </div>

      {loading && <LoadingState message="Loading settings..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadSettings} />}

      {!loading && !error && data && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* GitHub Connection Status Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-base font-semibold text-white">
              GitHub Integration Status
            </h2>
            <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950 p-4">
              <div className="flex items-center gap-2.5">
                {data.githubTokenConfigured ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-amber-400" />
                )}
                <span className="text-sm font-medium text-white">
                  {data.githubTokenConfigured
                    ? "GITHUB_TOKEN Connected"
                    : "GITHUB_TOKEN Not Set"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {data.githubTokenConfigured
                  ? "Authenticated mode active. Syncing will include both public and private repositories. Token value is kept strictly server-side in .env."
                  : "Set GITHUB_TOKEN in your .env file to sync private repositories and increase API rate limits. Without a token, you can still sync public repos by username."}
              </p>
            </div>
          </div>

          {/* Settings Form */}
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2"
          >
            {banner && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                  banner.type === "success"
                    ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
                    : "border-rose-500/30 bg-rose-950/30 text-rose-200"
                }`}
              >
                {banner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                )}
                <span>{banner.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="set-gh-user"
                className="block text-sm font-medium text-slate-200"
              >
                GitHub Username / Organization
              </label>
              <input
                id="set-gh-user"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="e.g. tech-solution-id"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">
                Used to sync public repositories when GITHUB_TOKEN is not configured.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-currency"
                  className="block text-sm font-medium text-slate-200"
                >
                  Default Dashboard Currency
                </label>
                <select
                  id="set-currency"
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="set-rate"
                  className="block text-sm font-medium text-slate-200"
                >
                  USD to IDR Exchange Rate
                </label>
                <input
                  id="set-rate"
                  type="number"
                  min={1000}
                  max={100000}
                  step={50}
                  required
                  value={usdToIdrRate}
                  onChange={(e) => setUsdToIdrRate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="set-latency"
                className="block text-sm font-medium text-slate-200"
              >
                Latency Alert Threshold (ms)
              </label>
              <input
                id="set-latency"
                type="number"
                min={50}
                max={30000}
                step={50}
                required
                value={latencyThresholdMs}
                onChange={(e) => setLatencyThresholdMs(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">
                Endpoints responding slower than this threshold are marked DEGRADED.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
