"use client";

import React from "react";
import { formatBusinessDate, formatINR } from "@/lib/datetime";

export function SalesTrendChart({
  data,
}: {
  data: Array<{
    business_date: string;
    sales: number;
    order_count: number;
    cash_sales: number;
    upi_sales: number;
  }>;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-[var(--color-text-secondary)] bg-[var(--color-surface-secondary)] rounded-[14px] border border-dashed border-[var(--color-border-hairline)]">
        No sales data for this period yet
      </div>
    );
  }

  const maxSales = Math.max(...data.map((d) => d.sales), 1);

  return (
    <div className="space-y-3">
      {/* Ledger · Ember DotCapBarChart */}
      <div className="h-[180px] pt-8 pb-1 px-2 flex items-end justify-between gap-2 sm:gap-3">
        {data.map((d) => {
          const isPeak = d.sales === maxSales && d.sales > 0;
          const isInactive = d.sales <= 0;
          const barHeightPx = Math.max(
            18,
            Math.round((d.sales / maxSales) * 108)
          );
          const compactAmt =
            d.sales >= 1000
              ? `₹${(d.sales / 1000).toFixed(1)}k`
              : `₹${d.sales}`;

          return (
            <div
              key={d.business_date}
              className="relative flex-1 min-w-[26px] h-full flex flex-col items-center justify-end gap-1.5 group"
              title={`${formatBusinessDate(d.business_date)}: ${formatINR(
                d.sales
              )} (${d.order_count} orders)`}
            >
              {isPeak && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-[var(--color-accent-default)] text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-xs tabular-nums">
                  {compactAmt}
                </div>
              )}

              <div
                className={`w-[6px] rounded-[3px] transition-all duration-300 ${
                  isPeak
                    ? "bg-[var(--color-accent-default)]"
                    : isInactive
                    ? "bg-[#6b7079]/25"
                    : "bg-[var(--color-action-primary)] group-hover:bg-[var(--color-accent-default)]"
                }`}
                style={{ height: `${barHeightPx}px` }}
              />

              <div
                className={`w-[7px] h-[7px] rounded-full shrink-0 ${
                  isPeak
                    ? "bg-[var(--color-accent-default)]"
                    : isInactive
                    ? "bg-[#6b7079]/25"
                    : "bg-[var(--color-action-primary)]"
                }`}
              />

              <span className="text-[11px] text-[var(--color-text-secondary)] tabular-nums truncate max-w-full">
                {formatBusinessDate(d.business_date).slice(0, 5)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[var(--color-text-secondary)] pt-1 border-t border-[var(--color-border-hairline)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--color-accent-default)]" />
          Peak Business Day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--color-action-primary)]" />
          Daily Sales
        </span>
      </div>
    </div>
  );
}

export function CashVsUpiChart({
  cash,
  upi,
}: {
  cash: number;
  upi: number;
}) {
  const total = cash + upi;
  const cashPct = total > 0 ? Math.round((cash / total) * 100) : 50;
  const upiPct = total > 0 ? 100 - cashPct : 50;

  return (
    <div className="space-y-4">
      <div className="h-2.5 w-full rounded-full overflow-hidden bg-[var(--color-surface-secondary)] flex gap-0.5">
        <div
          className="h-full rounded-full bg-[var(--color-action-primary)] transition-all duration-300"
          style={{ width: `${total > 0 ? cashPct : 0}%` }}
        />
        <div
          className="h-full rounded-full bg-[var(--color-accent-default)] transition-all duration-300"
          style={{ width: `${total > 0 ? upiPct : 0}%` }}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-[14px] bg-[var(--color-surface-secondary)]">
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] font-medium">
            <span className="w-2 h-2 rounded-full bg-[var(--color-action-primary)]" />
            Cash ({total > 0 ? cashPct : 0}%)
          </div>
          <div className="mt-1 text-lg font-medium text-[var(--color-text-primary)] tabular-nums">
            {formatINR(cash)}
          </div>
        </div>
        <div className="p-3.5 rounded-[14px] bg-[var(--color-accent-soft)]">
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-accent-default)] font-medium">
            <span className="w-2 h-2 rounded-full bg-[var(--color-accent-default)]" />
            UPI ({total > 0 ? upiPct : 0}%)
          </div>
          <div className="mt-1 text-lg font-medium text-[var(--color-text-primary)] tabular-nums">
            {formatINR(upi)}
          </div>
        </div>
      </div>
    </div>
  );
}

const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];

export function HorizontalBarList({
  items,
  emptyLabel = "No data available",
}: {
  items: Array<{ label: string; value: number; sublabel?: string }>;
  emptyLabel?: string;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-[var(--color-text-secondary)] bg-[var(--color-surface-secondary)] rounded-[14px] border border-dashed border-[var(--color-border-hairline)]">
        {emptyLabel}
      </div>
    );
  }
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        const barColor = CHART_COLORS[idx % CHART_COLORS.length];
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--color-text-primary)] truncate">
                {item.label}
              </span>
              <span className="font-semibold text-[var(--color-text-primary)] tabular-nums shrink-0">
                {formatINR(item.value)}
                {item.sublabel ? (
                  <span className="text-[var(--color-text-secondary)] font-normal ml-1.5">
                    {item.sublabel}
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
