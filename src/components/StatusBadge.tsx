import React from "react";

const VARIANT_STYLES: Record<string, string> = {
  // Health
  UP: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  DEGRADED: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  DOWN: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  UNKNOWN: "bg-slate-700/40 text-slate-300 ring-slate-600/40",

  // Project status
  ACTIVE: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  MAINTENANCE: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  PAUSED: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  ARCHIVED: "bg-slate-700/40 text-slate-400 ring-slate-600/40",

  // Billing status
  PAID: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  SENT: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  DRAFT: "bg-slate-700/50 text-slate-300 ring-slate-600/40",

  // Billing model
  FIXED: "bg-indigo-500/15 text-indigo-300 ring-indigo-500/30",
  USAGE_BASED: "bg-cyan-500/15 text-cyan-300 ring-cyan-500/30",
  TIERED_OVERAGE: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
};

const LABELS: Record<string, string> = {
  USAGE_BASED: "Usage-Based",
  TIERED_OVERAGE: "Tiered Overage",
  FIXED: "Fixed",
};

export function StatusBadge({
  value,
  label,
}: {
  value: string;
  label?: string;
}) {
  const style =
    VARIANT_STYLES[value] ?? "bg-slate-700/40 text-slate-300 ring-slate-600/40";
  const text = label ?? LABELS[value] ?? value;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {(value === "UP" || value === "DEGRADED" || value === "DOWN") && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            value === "UP"
              ? "bg-emerald-400"
              : value === "DEGRADED"
                ? "bg-amber-400"
                : "bg-rose-400"
          }`}
        />
      )}
      {text}
    </span>
  );
}
