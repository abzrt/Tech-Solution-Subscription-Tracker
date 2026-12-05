"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { FeeSimulatorCard } from "@/components/FeeSimulatorCard";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import {
  formatCurrency,
  formatNumber,
  getCurrentPeriodLabel,
} from "@/lib/formatters";
import {
  BILLING_CYCLES,
  BILLING_MODELS,
  BILLING_STATUSES,
  CURRENCIES,
  METRIC_TYPES,
  type BillingStatus,
} from "@/lib/validators";

interface SubscriptionItem {
  id: string;
  projectId: string;
  planName: string;
  clientName: string;
  billingModel: string;
  billingCycle: string;
  currency: string;
  baseFee: number;
  unitRate: number;
  includedUnits: number;
  overageRate: number;
  metricType: string;
  isActive: boolean;
  project: { id: string; name: string; slug: string };
}

interface StatementItem {
  id: string;
  periodLabel: string;
  usageTotal: number;
  baseAmount: number;
  usageAmount: number;
  overageAmount: number;
  totalAmount: number;
  currency: string;
  status: BillingStatus;
  notes: string | null;
  project: { id: string; name: string; slug: string };
  subscription: {
    id: string;
    planName: string;
    clientName: string;
    billingModel: string;
    billingCycle: string;
    metricType: string;
  };
}

interface ProjectOption {
  id: string;
  name: string;
  clientName: string | null;
}

export default function BillingPage() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [statements, setStatements] = useState<StatementItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [summary, setSummary] = useState({
    totalIdr: 0,
    totalUsd: 0,
    combinedInIdr: 0,
    combinedInUsd: 0,
  });
  const [paidSummary, setPaidSummary] = useState({
    totalIdr: 0,
    totalUsd: 0,
    combinedInIdr: 0,
    combinedInUsd: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [generating, setGenerating] = useState(false);

  // Add subscription modal
  const [showSubModal, setShowSubModal] = useState(false);
  const [savingSub, setSavingSub] = useState(false);
  const [subForm, setSubForm] = useState({
    projectId: "",
    planName: "",
    clientName: "",
    billingModel: "FIXED",
    billingCycle: "MONTHLY",
    currency: "IDR",
    baseFee: "5000000",
    unitRate: "0",
    includedUnits: "0",
    overageRate: "0",
    metricType: "API_CALLS",
  });

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const billingParams = new URLSearchParams();
      if (statusFilter !== "ALL") billingParams.set("status", statusFilter);

      const [subsRes, billsRes, projRes] = await Promise.all([
        fetch("/api/subscriptions", { cache: "no-store" }),
        fetch(`/api/billing?${billingParams.toString()}`, { cache: "no-store" }),
        fetch("/api/projects", { cache: "no-store" }),
      ]);

      const [subsJson, billsJson, projJson] = await Promise.all([
        subsRes.json(),
        billsRes.json(),
        projRes.json(),
      ]);

      if (!subsRes.ok || !billsRes.ok || !projRes.ok) {
        throw new Error(
          billsJson?.error?.message ||
            subsJson?.error?.message ||
            "Failed to load billing data"
        );
      }

      setSubscriptions(subsJson.data.subscriptions);
      setStatements(billsJson.data.statements);
      setSummary(billsJson.data.summary);
      setPaidSummary(billsJson.data.paidSummary);
      setProjects(projJson.data.projects);

      if (!subForm.projectId && projJson.data.projects.length > 0) {
        setSubForm((prev) => ({
          ...prev,
          projectId: projJson.data.projects[0].id,
          clientName: projJson.data.projects[0].clientName || "",
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, subForm.projectId]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const handleGenerateStatements = async () => {
    setGenerating(true);
    setBanner(null);
    try {
      const periodLabel = getCurrentPeriodLabel();
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodLabel }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to generate statements");
      }
      setBanner({
        type: "success",
        text: `Generated/refreshed ${json.data.count} billing statement(s) for ${json.data.periodLabel}.`,
      });
      await loadBillingData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to generate statements",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: BillingStatus) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/billing/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to update statement status");
      }
      setBanner({ type: "success", text: `Statement marked as ${nextStatus}.` });
      await loadBillingData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update status",
      });
    }
  };

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSub(true);
    setBanner(null);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: subForm.projectId,
          planName: subForm.planName,
          clientName: subForm.clientName,
          billingModel: subForm.billingModel,
          billingCycle: subForm.billingCycle,
          currency: subForm.currency,
          baseFee: Number(subForm.baseFee) || 0,
          unitRate: Number(subForm.unitRate) || 0,
          includedUnits: Number(subForm.includedUnits) || 0,
          overageRate: Number(subForm.overageRate) || 0,
          metricType: subForm.metricType,
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to create subscription");
      }
      setShowSubModal(false);
      setSubForm((prev) => ({ ...prev, planName: "" }));
      setBanner({
        type: "success",
        text: `Subscription "${json.data.planName}" created.`,
      });
      await loadBillingData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create subscription",
      });
    } finally {
      setSavingSub(false);
    }
  };

  const handleDeleteSubscription = async (id: string, planName: string) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to delete subscription");
      }
      setBanner({ type: "success", text: `Deleted plan "${planName}".` });
      await loadBillingData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete subscription",
      });
    }
  };

  const exportUrl =
    statusFilter !== "ALL"
      ? `/api/billing/export?status=${encodeURIComponent(statusFilter)}`
      : "/api/billing/export";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Subscriptions &amp; Fee Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage Fixed, Usage-Based, and Tiered Overage plans in IDR &amp; USD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateStatements}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            {generating ? "Generating..." : "Generate Statements"}
          </button>

          <a
            href={exportUrl}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>

          <button
            type="button"
            onClick={() => setShowSubModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            New Subscription
          </button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/30 bg-rose-950/30 text-rose-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading && <LoadingState message="Loading subscriptions & billing statements..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadBillingData} />}

      {!loading && !error && (
        <>
          {/* Revenue Totals */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Total Billed (IDR)
              </p>
              <p className="mt-2 text-xl font-bold text-white">
                {formatCurrency(summary.totalIdr, "IDR")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Total Billed (USD)
              </p>
              <p className="mt-2 text-xl font-bold text-white">
                {formatCurrency(summary.totalUsd, "USD")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Combined Equivalent (IDR)
              </p>
              <p className="mt-2 text-xl font-bold text-emerald-400">
                {formatCurrency(summary.combinedInIdr, "IDR")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">
                Collected / Paid (IDR Eq.)
              </p>
              <p className="mt-2 text-xl font-bold text-sky-400">
                {formatCurrency(paidSummary.combinedInIdr, "IDR")}
              </p>
            </div>
          </div>

          {/* Active Subscriptions */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-4 text-base font-semibold text-white">
              Active Subscription Plans ({subscriptions.length})
            </h2>
            {subscriptions.length === 0 ? (
              <EmptyState
                title="No subscription plans yet"
                description="Create your first client subscription plan to calculate fees automatically."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="pb-3 pr-4">Plan &amp; Client</th>
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4">Model</th>
                      <th className="pb-3 pr-4">Pricing Terms</th>
                      <th className="pb-3 pr-4">Cycle</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {subscriptions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-white">{sub.planName}</p>
                          <p className="text-xs text-slate-400">{sub.clientName}</p>
                        </td>
                        <td className="py-3 pr-4 text-slate-300">{sub.project.name}</td>
                        <td className="py-3 pr-4">
                          <StatusBadge value={sub.billingModel} />
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-300">
                          {sub.billingModel === "FIXED" && (
                            <span>{formatCurrency(sub.baseFee, sub.currency)}</span>
                          )}
                          {sub.billingModel === "USAGE_BASED" && (
                            <span>
                              {formatCurrency(sub.unitRate, sub.currency)} / {sub.metricType}
                            </span>
                          )}
                          {sub.billingModel === "TIERED_OVERAGE" && (
                            <span>
                              {formatCurrency(sub.baseFee, sub.currency)} +{" "}
                              {formatCurrency(sub.overageRate, sub.currency)} over{" "}
                              {formatNumber(sub.includedUnits)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-400">
                          {sub.billingCycle}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSubscription(sub.id, sub.planName)}
                            aria-label={`Delete ${sub.planName}`}
                            className="inline-flex items-center rounded-md p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Billing Statements */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-white">
                Billing Statements ({statements.length})
              </h2>
              <div className="flex items-center gap-2">
                <label htmlFor="billing-status-filter" className="text-xs text-slate-400">
                  Status:
                </label>
                <select
                  id="billing-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="ALL">All</option>
                  {BILLING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {statements.length === 0 ? (
              <EmptyState
                title="No billing statements found"
                description="Click 'Generate Statements' to calculate current-period fees from active plans and usage metrics."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="pb-3 pr-4">Period</th>
                      <th className="pb-3 pr-4">Project / Client</th>
                      <th className="pb-3 pr-4">Model</th>
                      <th className="pb-3 pr-4">Usage</th>
                      <th className="pb-3 pr-4">Total Fee</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 text-right">Update Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {statements.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                          {st.periodLabel}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-white">{st.project.name}</p>
                          <p className="text-xs text-slate-400">
                            {st.subscription.clientName}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge value={st.subscription.billingModel} />
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                          {formatNumber(st.usageTotal)}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-white">
                          {formatCurrency(st.totalAmount, st.currency)}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge value={st.status} />
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
                            {BILLING_STATUSES.map((statusOption) => (
                              <button
                                key={statusOption}
                                type="button"
                                onClick={() => handleStatusChange(st.id, statusOption)}
                                disabled={st.status === statusOption}
                                className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                                  st.status === statusOption
                                    ? "bg-emerald-500 text-slate-950"
                                    : "text-slate-400 hover:text-white"
                                }`}
                              >
                                {statusOption}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Interactive Fee Simulator */}
          <FeeSimulatorCard />
        </>
      )}

      {/* New Subscription Modal */}
      {showSubModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-sub-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="new-sub-title" className="text-lg font-semibold text-white">
                New Subscription Plan
              </h2>
              <button
                type="button"
                onClick={() => setShowSubModal(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubscription} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="sub-project" className="block text-xs font-medium text-slate-300">
                  Project *
                </label>
                <select
                  id="sub-project"
                  required
                  value={subForm.projectId}
                  onChange={(e) => {
                    const proj = projects.find((p) => p.id === e.target.value);
                    setSubForm({
                      ...subForm,
                      projectId: e.target.value,
                      clientName: proj?.clientName || subForm.clientName,
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sub-plan" className="block text-xs font-medium text-slate-300">
                    Plan Name *
                  </label>
                  <input
                    id="sub-plan"
                    required
                    value={subForm.planName}
                    onChange={(e) => setSubForm({ ...subForm, planName: e.target.value })}
                    placeholder="Enterprise Cloud Plan"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sub-client" className="block text-xs font-medium text-slate-300">
                    Client Name *
                  </label>
                  <input
                    id="sub-client"
                    required
                    value={subForm.clientName}
                    onChange={(e) =>
                      setSubForm({ ...subForm, clientName: e.target.value })
                    }
                    placeholder="PT Client Indonesia"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="sub-model" className="block text-xs font-medium text-slate-300">
                    Billing Model
                  </label>
                  <select
                    id="sub-model"
                    value={subForm.billingModel}
                    onChange={(e) =>
                      setSubForm({ ...subForm, billingModel: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {BILLING_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sub-cycle" className="block text-xs font-medium text-slate-300">
                    Cycle
                  </label>
                  <select
                    id="sub-cycle"
                    value={subForm.billingCycle}
                    onChange={(e) =>
                      setSubForm({ ...subForm, billingCycle: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {BILLING_CYCLES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sub-currency" className="block text-xs font-medium text-slate-300">
                    Currency
                  </label>
                  <select
                    id="sub-currency"
                    value={subForm.currency}
                    onChange={(e) => setSubForm({ ...subForm, currency: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {subForm.billingModel !== "USAGE_BASED" && (
                  <div>
                    <label htmlFor="sub-base" className="block text-xs font-medium text-slate-300">
                      Base Fee ({subForm.currency})
                    </label>
                    <input
                      id="sub-base"
                      type="number"
                      min={0}
                      step="any"
                      value={subForm.baseFee}
                      onChange={(e) => setSubForm({ ...subForm, baseFee: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                {subForm.billingModel === "USAGE_BASED" && (
                  <div>
                    <label htmlFor="sub-unit" className="block text-xs font-medium text-slate-300">
                      Unit Rate ({subForm.currency})
                    </label>
                    <input
                      id="sub-unit"
                      type="number"
                      min={0}
                      step="any"
                      value={subForm.unitRate}
                      onChange={(e) => setSubForm({ ...subForm, unitRate: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="sub-metric" className="block text-xs font-medium text-slate-300">
                    Metered Metric
                  </label>
                  <select
                    id="sub-metric"
                    value={subForm.metricType}
                    onChange={(e) => setSubForm({ ...subForm, metricType: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {METRIC_TYPES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {subForm.billingModel === "TIERED_OVERAGE" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sub-inc" className="block text-xs font-medium text-slate-300">
                      Included Units
                    </label>
                    <input
                      id="sub-inc"
                      type="number"
                      min={0}
                      step="any"
                      value={subForm.includedUnits}
                      onChange={(e) =>
                        setSubForm({ ...subForm, includedUnits: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sub-ovg" className="block text-xs font-medium text-slate-300">
                      Overage Rate ({subForm.currency})
                    </label>
                    <input
                      id="sub-ovg"
                      type="number"
                      min={0}
                      step="any"
                      value={subForm.overageRate}
                      onChange={(e) =>
                        setSubForm({ ...subForm, overageRate: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowSubModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {savingSub ? "Creating..." : "Create Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
