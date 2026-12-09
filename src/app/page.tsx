"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  Banknote,
  Smartphone,
  ReceiptText,
  TrendingUp,
  Play,
  Square,
  AlertTriangle,
  PlusCircle,
  Clock,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  CashVsUpiChart,
  HorizontalBarList,
  SalesTrendChart,
} from "@/components/ui/Charts";
import {
  CloseCounterModal,
  OpenCounterModal,
} from "@/components/CounterModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatDuration,
  formatINR,
} from "@/lib/datetime";
import type { Order, Product, SessionSummary } from "@/lib/types";

type RangeType = "today" | "yesterday" | "7d" | "month" | "custom";

interface RangeMetricsSnapshot {
  total_sales: number;
  total_orders: number;
  total_items_sold: number;
  cancelled_orders: number;
  cash_collection: number;
  upi_collection: number;
  total_expenses: number;
  cash_expenses: number;
  upi_expenses: number;
  total_refunds: number;
  net_sales_after_expenses: number;
}

interface DashboardResponse {
  range: RangeType;
  startDate: string;
  endDate: string;
  activeBusinessDate: string;
  metrics: RangeMetricsSnapshot & {
    avg_daily_sales: number;
    projected_monthly_sales: number;
    forecast_days_count: number;
  };
  todayMetrics?: RangeMetricsSnapshot;
  monthMetrics?: RangeMetricsSnapshot;
  trend: Array<{
    business_date: string;
    order_count: number;
    sales: number;
    cash_sales: number;
    upi_sales: number;
  }>;
  productSales: Array<{
    product_id: number;
    product_name: string;
    qty_sold: number;
    revenue: number;
  }>;
  lowStockAlerts: Product[];
  recentOrders: Order[];
  currentSessionSummary: SessionSummary | null;
}

export default function DashboardPage() {
  const [range, setRange] = useState<RangeType>("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [clockText, setClockText] = useState("");

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }).format(new Date())
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range });
      if (range === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json?.metrics) {
        return;
      }
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeSession =
    data?.currentSessionSummary?.session?.status === "open"
      ? data.currentSessionSummary
      : null;

  const isMonthView = range === "month";
  const secondaryMetrics = isMonthView ? data?.todayMetrics : data?.monthMetrics;
  const secondaryTag = isMonthView ? "Today" : "Month";
  const rangePrefix =
    range === "month"
      ? "Monthly"
      : range === "today"
        ? "Today's"
        : range === "yesterday"
          ? "Yesterday's"
          : range === "7d"
            ? "7 Days"
            : "Period";

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* SORATH Ledger·Ember Header (compact edge-to-edge top bar on mobile, card on sm+) */}
      <header className="-mx-4 -mt-4 sm:mx-0 sm:mt-0 bg-[var(--color-surface-card)] border-b border-[var(--color-border-hairline)] sm:border sm:rounded-[16px] px-3.5 py-2.5 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <img
              src="/brand/sorath-logo.jpg"
              alt="SORATH KHAJUR DOODH"
              className="w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl object-cover border border-[var(--color-border-hairline)] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <h1 className="text-[14px] sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px] truncate">
                  SORATH KHAJUR DOODH
                </h1>
                <Badge variant={activeSession ? "success" : "default"} className="shrink-0">
                  {activeSession ? "Counter Open" : "Counter Closed"}
                </Badge>
              </div>
              <div className="mt-0.5 flex items-center justify-between sm:justify-start gap-2 text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                  <span className="hidden sm:inline">{clockText || "IST"}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="font-medium text-[var(--color-text-primary)] truncate">
                    Business Date: {data ? formatBusinessDate(data.activeBusinessDate) : "—"}
                  </span>
                  {activeSession && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5 text-[var(--color-status-income)] font-medium shrink-0">
                        <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        {formatDuration(activeSession.session.opened_at)}
                      </span>
                    </>
                  )}
                </div>

                {/* Mobile inline actions (no wasted row) */}
                <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={loadDashboard}
                    aria-label="Refresh"
                    className="w-7 h-7 rounded-full border border-[var(--color-border-hairline)] bg-[var(--color-surface-secondary)] flex items-center justify-center text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                  {activeSession ? (
                    <button
                      type="button"
                      onClick={() => setCloseModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-status-expense)] text-white text-[11px] font-medium cursor-pointer"
                    >
                      <Square className="w-3 h-3" />
                      Close
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!data && loading}
                      onClick={() => setOpenModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-action-primary)] text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" />
                      Open
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Desktop/tablet actions */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={loadDashboard}
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            {activeSession ? (
              <Button
                variant="danger"
                size="md"
                onClick={() => setCloseModal(true)}
              >
                <Square className="w-4 h-4" />
                Close Counter
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                disabled={!data && loading}
                onClick={() => setOpenModal(true)}
              >
                <Play className="w-4 h-4" />
                Open Counter
              </Button>
            )}
            <Link href="/orders/new">
              <Button variant="gold" size="md">
                <PlusCircle className="w-4 h-4" />
                New Order
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Segmented Date Range Filters */}
      <div className="flex flex-col gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[var(--color-border-hairline)] overflow-x-auto max-w-full">
          {(
            [
              { id: "month", label: "Month" },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7d", label: "7 Days" },
              { id: "custom", label: "Custom" },
            ] as Array<{ id: RangeType; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRange(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                range === tab.id
                  ? "bg-[var(--color-action-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {range === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3.5 py-2 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-xs font-medium focus:outline-none focus:border-[var(--color-accent-default)]"
            />
            <span className="text-xs text-[var(--color-text-secondary)]">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3.5 py-2 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-xs font-medium focus:outline-none focus:border-[var(--color-accent-default)]"
            />
          </div>
        )}
      </div>

      {/* Main Business Metrics (4 Unified Ledger·Ember Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* 1. Total Sales (Inverse #1c1d1f Hero Card with Cash & UPI mini-KPIs) */}
        <div className="rounded-[16px] border border-[var(--color-border-inverse)] bg-[var(--color-surface-inverse)] text-[var(--color-text-on-inverse)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#2a2b2e] text-[var(--color-accent-default)] flex items-center justify-center shrink-0">
                  <IndianRupee className="w-4 h-4" />
                </div>
                <span className="text-[13px] font-medium text-[var(--color-text-on-inverse-secondary)]">
                  {rangePrefix} Sales
                </span>
              </div>
            </div>
            <div className="mt-3 text-[26px] font-medium tracking-[-0.5px] tabular-nums text-white flex items-baseline gap-0.5">
              <span className="text-[17px] font-normal text-[var(--color-text-on-inverse-secondary)]">₹</span>
              <span>
                {new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
                  data?.metrics?.total_sales ?? 0
                )}
              </span>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="px-3 py-2 rounded-[12px] bg-[#2a2b2e]">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-on-inverse-secondary)]">
                <Banknote className="w-3 h-3 text-[var(--color-status-income)]" />
                Cash
              </div>
              <div className="text-xs font-semibold text-white tabular-nums mt-0.5">
                {formatINR(data?.metrics?.cash_collection ?? 0)}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[#2a2b2e]">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-on-inverse-secondary)]">
                <Smartphone className="w-3 h-3 text-[var(--color-accent-default)]" />
                UPI
              </div>
              <div className="text-xs font-semibold text-white tabular-nums mt-0.5">
                {formatINR(data?.metrics?.upi_collection ?? 0)}
              </div>
            </div>
            <div className="col-span-2 px-3 py-2 rounded-[12px] bg-[#2a2b2e] flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--color-text-on-inverse-secondary)]">
                {secondaryTag} Sales
              </span>
              <span className="text-xs font-semibold text-white tabular-nums">
                {formatINR(secondaryMetrics?.total_sales ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Orders (Card with Cups/Plates, Cancelled & Today/Month swap mini-KPIs) */}
        <div className="rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-default)] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-[13px] font-medium text-[var(--color-text-secondary)]">
                {rangePrefix} Orders
              </span>
            </div>
            <div className="mt-3 text-[26px] font-medium tracking-[-0.5px] tabular-nums text-[var(--color-text-primary)]">
              {String(data?.metrics?.total_orders ?? 0)}
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)]">
              <div className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                Cups / Plates
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {data?.metrics?.total_items_sold ?? 0}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)]">
              <div className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                Cancelled
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {data?.metrics?.cancelled_orders ?? 0}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-accent-soft)]">
              <div className="text-[11px] font-medium text-[var(--color-accent-default)]">
                {secondaryTag} Orders
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {secondaryMetrics?.total_orders ?? 0}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-accent-soft)]">
              <div className="text-[11px] font-medium text-[var(--color-accent-default)]">
                {secondaryTag} Cups
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {secondaryMetrics?.total_items_sold ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Expenses (with Cash, UPI & Today/Month swap mini-KPIs) */}
        <div className="rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#fdecec] text-[var(--color-status-expense)] flex items-center justify-center shrink-0">
                <ReceiptText className="w-4 h-4" />
              </div>
              <span className="text-[13px] font-medium text-[var(--color-text-secondary)]">
                {rangePrefix} Expenses
              </span>
            </div>
            <div className="mt-3 text-[26px] font-medium tracking-[-0.5px] tabular-nums text-[var(--color-text-primary)] flex items-baseline gap-0.5">
              <span className="text-[17px] font-normal text-[var(--color-text-secondary)]">₹</span>
              <span>
                {new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
                  data?.metrics?.total_expenses ?? 0
                )}
              </span>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)]">
              <div className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                Cash Exp
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {formatINR(data?.metrics?.cash_expenses ?? 0)}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)]">
              <div className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                UPI Exp
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {formatINR(data?.metrics?.upi_expenses ?? 0)}
              </div>
            </div>
            <div className="col-span-2 px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                {secondaryTag} Expenses
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums">
                {formatINR(secondaryMetrics?.total_expenses ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Net Sales & 30-Day Forecast */}
        <div className="rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#e8f7f0] text-[var(--color-status-income)] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <span className="text-[13px] font-medium text-[var(--color-text-secondary)]">
                {rangePrefix} Net Sales
              </span>
            </div>
            <div className="mt-3 text-[26px] font-medium tracking-[-0.5px] tabular-nums text-[var(--color-text-primary)] flex items-baseline gap-0.5">
              <span className="text-[17px] font-normal text-[var(--color-text-secondary)]">₹</span>
              <span>
                {new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
                  data?.metrics?.net_sales_after_expenses ?? 0
                )}
              </span>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)]">
              <div className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                Avg / Day
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {formatINR(data?.metrics?.avg_daily_sales ?? 0)}
              </div>
            </div>
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-accent-soft)]">
              <div className="text-[11px] font-medium text-[var(--color-accent-default)]">
                30d Forecast
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                {formatINR(data?.metrics?.projected_monthly_sales ?? 0)}
              </div>
            </div>
            <div className="col-span-2 px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                {secondaryTag} Net Sales
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums">
                {formatINR(secondaryMetrics?.net_sales_after_expenses ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Current Counter Session Overview + Cash vs UPI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-minimal p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)] tracking-[-0.1px]">
                Counter Session Overview
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {data?.currentSessionSummary
                  ? `${data.currentSessionSummary.session.id} (${data.currentSessionSummary.session.status.toUpperCase()})`
                  : "No counter session started yet"}
              </p>
            </div>
            <Link
              href="/counter"
              className="text-xs font-medium text-[var(--color-accent-default)] hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data?.currentSessionSummary ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-[12px] bg-[var(--color-surface-secondary)]">
                <div className="text-[var(--color-text-secondary)]">Opening Cash</div>
                <div className="font-semibold text-sm text-[var(--color-text-primary)] tabular-nums mt-0.5">
                  {formatINR(data.currentSessionSummary.session.opening_cash)}
                </div>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--color-surface-secondary)]">
                <div className="text-[var(--color-text-secondary)]">Cash Sales</div>
                <div className="font-semibold text-sm text-[var(--color-status-income)] tabular-nums mt-0.5">
                  +{formatINR(data.currentSessionSummary.cash_sales)}
                </div>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--color-surface-secondary)]">
                <div className="text-[var(--color-text-secondary)]">UPI Sales</div>
                <div className="font-semibold text-sm text-[#3b6ff5] tabular-nums mt-0.5">
                  {formatINR(data.currentSessionSummary.upi_sales)}
                </div>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--color-surface-secondary)]">
                <div className="text-[var(--color-text-secondary)]">Cash Expenses</div>
                <div className="font-semibold text-sm text-[var(--color-status-expense)] tabular-nums mt-0.5">
                  -{formatINR(data.currentSessionSummary.cash_expenses)}
                </div>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--color-accent-soft)] col-span-2">
                <div className="text-[var(--color-accent-default)] font-medium">
                  Expected Closing Cash
                </div>
                <div className="font-semibold text-base text-[var(--color-text-primary)] tabular-nums mt-0.5">
                  {formatINR(data.currentSessionSummary.expected_closing_cash)}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-3 bg-[var(--color-surface-secondary)] rounded-[14px] border border-dashed border-[var(--color-border-hairline)]">
              <p className="text-xs text-[var(--color-text-secondary)]">
                Open the counter to start tracking today&apos;s cash & orders.
              </p>
              <Button size="sm" onClick={() => setOpenModal(true)}>
                <Play className="w-3.5 h-3.5" /> Open Counter Now
              </Button>
            </div>
          )}
        </div>

        <div className="card-minimal p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)] tracking-[-0.1px]">
              Cash vs UPI Collection
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              UPI is tracked separately from physical cash drawer
            </p>
          </div>
          <CashVsUpiChart
            cash={data?.metrics?.cash_collection ?? 0}
            upi={data?.metrics?.upi_collection ?? 0}
          />
        </div>
      </div>

      {/* Sales Trend & Best Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)] tracking-[-0.1px]">
              Sales Trend (by Business Date)
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Daily sales across business days
            </p>
          </div>
          <SalesTrendChart data={data?.trend ?? []} />
        </div>

        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)] tracking-[-0.1px]">
                Best-Selling Products
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Product-wise revenue & units
              </p>
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-[var(--color-accent-default)] hover:underline"
            >
              Full Report
            </Link>
          </div>
          <HorizontalBarList
            items={(data?.productSales ?? []).slice(0, 6).map((p) => ({
              label: p.product_name,
              value: p.revenue,
              sublabel: `${p.qty_sold} sold`,
            }))}
            emptyLabel="No product sales recorded in this range"
          />
        </div>
      </div>

      {/* Low Stock Alerts & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--color-status-warning-text)]" />
              Inventory Alerts
            </h2>
            <Link
              href="/inventory"
              className="text-xs font-medium text-[var(--color-accent-default)] hover:underline"
            >
              Manage Stock
            </Link>
          </div>
          {(data?.lowStockAlerts ?? []).length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--color-status-income)] bg-[#e8f7f0] rounded-[14px] border border-[#bde8d4]">
              All products are sufficiently stocked!
            </div>
          ) : (
            <div className="space-y-2">
              {data!.lowStockAlerts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-3 rounded-[12px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8]"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--color-text-primary)]">
                      {p.name}
                    </div>
                    <div className="text-xs text-[var(--color-status-warning-text)]">
                      Threshold: {p.low_stock_threshold} units
                    </div>
                  </div>
                  <Badge variant={p.current_stock === 0 ? "danger" : "warning"}>
                    {p.current_stock} left
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[15px] sm:text-base text-[var(--color-text-primary)]">
              Recent Transactions
            </h2>
            <Link
              href="/history"
              className="text-xs font-medium text-[var(--color-accent-default)] hover:underline"
            >
              View All
            </Link>
          </div>
          {(data?.recentOrders ?? []).length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--color-text-secondary)] bg-[var(--color-surface-secondary)] rounded-[14px] border border-dashed border-[var(--color-border-hairline)]">
              No orders yet for this period
            </div>
          ) : (
            <div className="space-y-2">
              {data!.recentOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setReceiptOrder(o)}
                  className="w-full text-left flex items-center justify-between p-3 rounded-[12px] bg-[var(--color-surface-secondary)] hover:bg-[#e5e7eb]/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                        {o.id}
                      </span>
                      {o.is_late_entry === 1 && (
                        <Badge variant="warning">Late Entry</Badge>
                      )}
                      {o.status === "cancelled" && (
                        <Badge variant="danger">Cancelled</Badge>
                      )}
                      {o.created_by && (
                        <Badge variant="default">By {o.created_by}</Badge>
                      )}
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)] truncate mt-0.5">
                      {(o.items ?? [])
                        .map((i) => `${i.product_name} ×${i.quantity}`)
                        .join(", ")}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                      {formatDateTimeIST(o.created_at)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <div className="font-semibold text-sm text-[var(--color-text-primary)] tabular-nums">
                      {formatINR(o.total)}
                    </div>
                    <Badge variant={o.payment_method === "Cash" ? "brown" : "gold"}>
                      {o.payment_method}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <OpenCounterModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onSuccess={loadDashboard}
      />
      <CloseCounterModal
        open={closeModal}
        onClose={() => setCloseModal(false)}
        summary={activeSession}
        onSuccess={loadDashboard}
      />
      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
      />
    </div>
  );
}
