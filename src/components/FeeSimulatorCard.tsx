"use client";

import React, { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { calculateSubscriptionFee } from "@/services/feeCalculatorService";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { BillingCycle, BillingModel, Currency } from "@/lib/validators";

export function FeeSimulatorCard() {
  const [billingModel, setBillingModel] = useState<BillingModel>("TIERED_OVERAGE");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [currency, setCurrency] = useState<Currency>("IDR");
  const [baseFee, setBaseFee] = useState<number>(8500000);
  const [unitRate, setUnitRate] = useState<number>(200);
  const [includedUnits, setIncludedUnits] = useState<number>(50000);
  const [overageRate, setOverageRate] = useState<number>(150);
  const [usageTotal, setUsageTotal] = useState<number>(68000);

  const breakdown = useMemo(
    () =>
      calculateSubscriptionFee({
        billingModel,
        billingCycle,
        currency,
        baseFee,
        unitRate,
        includedUnits,
        overageRate,
        usageTotal,
        prorateYearlyToMonthly: true,
      }),
    [billingModel, billingCycle, currency, baseFee, unitRate, includedUnits, overageRate, usageTotal]
  );

  const handleCurrencyChange = (nextCurrency: Currency) => {
    setCurrency(nextCurrency);
    if (nextCurrency === "USD") {
      setBaseFee(500);
      setUnitRate(0.008);
      setIncludedUnits(50000);
      setOverageRate(0.01);
    } else {
      setBaseFee(8500000);
      setUnitRate(200);
      setIncludedUnits(50000);
      setOverageRate(150);
    }
  };

  return (
    <section
      aria-labelledby="fee-simulator-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
          <Calculator className="h-5 w-5" />
        </div>
        <div>
          <h2 id="fee-simulator-heading" className="text-base font-semibold text-white">
            What-If Fee Simulator
          </h2>
          <p className="text-xs text-slate-400">
            Test pricing models &amp; usage volumes before assigning a subscription plan.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          <div>
            <label
              htmlFor="sim-model"
              className="block text-xs font-medium text-slate-300"
            >
              Billing Model
            </label>
            <select
              id="sim-model"
              value={billingModel}
              onChange={(e) => setBillingModel(e.target.value as BillingModel)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="FIXED">Fixed Retainer</option>
              <option value="USAGE_BASED">Usage-Based</option>
              <option value="TIERED_OVERAGE">Tiered Overage</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="sim-currency"
                className="block text-xs font-medium text-slate-300"
              >
                Currency
              </label>
              <select
                id="sim-currency"
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value as Currency)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="IDR">IDR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="sim-cycle"
                className="block text-xs font-medium text-slate-300"
              >
                Cycle
              </label>
              <select
                id="sim-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly (÷12)</option>
              </select>
            </div>
          </div>

          {billingModel !== "USAGE_BASED" && (
            <div>
              <label
                htmlFor="sim-base-fee"
                className="block text-xs font-medium text-slate-300"
              >
                Base Fee ({currency})
              </label>
              <input
                id="sim-base-fee"
                type="number"
                min={0}
                step={currency === "USD" ? 10 : 100000}
                value={baseFee}
                onChange={(e) => setBaseFee(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {billingModel === "USAGE_BASED" && (
            <div>
              <label
                htmlFor="sim-unit-rate"
                className="block text-xs font-medium text-slate-300"
              >
                Unit Rate ({currency} / unit)
              </label>
              <input
                id="sim-unit-rate"
                type="number"
                min={0}
                step={currency === "USD" ? 0.001 : 10}
                value={unitRate}
                onChange={(e) => setUnitRate(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {billingModel === "TIERED_OVERAGE" && (
            <>
              <div>
                <label
                  htmlFor="sim-included"
                  className="block text-xs font-medium text-slate-300"
                >
                  Included Units
                </label>
                <input
                  id="sim-included"
                  type="number"
                  min={0}
                  step={1000}
                  value={includedUnits}
                  onChange={(e) => setIncludedUnits(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-overage-rate"
                  className="block text-xs font-medium text-slate-300"
                >
                  Overage Rate ({currency} / extra unit)
                </label>
                <input
                  id="sim-overage-rate"
                  type="number"
                  min={0}
                  step={currency === "USD" ? 0.001 : 10}
                  value={overageRate}
                  onChange={(e) => setOverageRate(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </>
          )}

          {billingModel !== "FIXED" && (
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="sim-usage"
                  className="text-xs font-medium text-slate-300"
                >
                  Simulated Monthly Usage
                </label>
                <span className="text-xs font-semibold text-emerald-400">
                  {formatNumber(usageTotal)} units
                </span>
              </div>
              <input
                id="sim-usage"
                type="range"
                min={0}
                max={250000}
                step={1000}
                value={usageTotal}
                onChange={(e) => setUsageTotal(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-500"
              />
            </div>
          )}
        </div>

        {/* Result Summary Box */}
        <div className="flex flex-col justify-between rounded-xl border border-emerald-500/25 bg-slate-950/90 p-4">
          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Estimated Monthly Fee
            </p>
            <p className="text-2xl font-bold text-white">
              {formatCurrency(breakdown.totalAmount, currency)}
            </p>
            <div className="space-y-1.5 border-t border-slate-800 pt-3 text-xs text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Base Fee</span>
                <span>{formatCurrency(breakdown.baseAmount, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Usage Fee</span>
                <span>{formatCurrency(breakdown.usageAmount, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  Overage ({formatNumber(breakdown.overageUnits)} units)
                </span>
                <span>{formatCurrency(breakdown.overageAmount, currency)}</span>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-slate-500">
            {billingCycle === "YEARLY"
              ? "Yearly base fee is prorated ÷ 12 for monthly estimate."
              : "Calculated for a standard 1-month billing period."}
          </p>
        </div>
      </div>
    </section>
  );
}
