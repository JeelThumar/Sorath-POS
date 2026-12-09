"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { jsPDF } from "jspdf";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { MetricCard } from "@/components/ui/MetricCard";
import {
  CashVsUpiChart,
  HorizontalBarList,
  SalesTrendChart,
} from "@/components/ui/Charts";
import { useToast } from "@/components/ui/Toast";
import {
  addDays,
  formatBusinessDate,
  formatDateTimeIST,
  formatINR,
  getKolkataDateString,
} from "@/lib/datetime";
import type { SessionSummary } from "@/lib/types";

interface ReportsResponse {
  startDate: string;
  endDate: string;
  summary: {
    total_sales: number;
    total_orders: number;
    total_items_sold: number;
    cash_collection: number;
    upi_collection: number;
    total_expenses: number;
    cash_expenses: number;
    upi_expenses: number;
    total_refunds: number;
    net_sales_after_expenses: number;
  };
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
  expenseByCategory: Array<{
    category: string;
    count: number;
    total: number;
    cash_total: number;
    upi_total: number;
  }>;
  sessions: SessionSummary[];
}

export default function ReportsPage() {
  const { showToast } = useToast();
  const today = getKolkataDateString();
  const [startDate, setStartDate] = useState(addDays(today, -6));
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState<ReportsResponse | null>(null);

  const loadReports = useCallback(async () => {
    const res = await fetch(
      `/api/reports?startDate=${startDate}&endDate=${endDate}`
    );
    const json = await res.json();
    setData(json);
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function applyPreset(days: number) {
    setEndDate(today);
    setStartDate(days === 0 ? today : addDays(today, -days));
  }

  function exportCsv() {
    if (!data) return;
    const rows = [
      ["SORATH KHAJUR DOODH - Business Report"],
      [`Period: ${formatBusinessDate(startDate)} to ${formatBusinessDate(endDate)}`],
      [],
      ["Metric", "Value"],
      ["Total Sales", data.summary.total_sales],
      ["Total Orders", data.summary.total_orders],
      ["Cash Collection", data.summary.cash_collection],
      ["UPI Collection", data.summary.upi_collection],
      ["Total Expenses", data.summary.total_expenses],
      ["Net Sales After Expenses", data.summary.net_sales_after_expenses],
      [],
      ["Product", "Qty Sold", "Revenue"],
      ...data.productSales.map((p) => [p.product_name, p.qty_sold, p.revenue]),
      [],
      ["Session ID", "Business Date", "Status", "Orders", "Net Sales", "Cash Sales", "UPI Sales", "Expenses", "Expected Cash", "Actual Cash"],
      ...data.sessions.map((s) => [
        s.session.id,
        formatBusinessDate(s.session.business_date),
        s.session.status,
        s.completed_orders,
        s.net_sales,
        s.cash_sales,
        s.upi_sales,
        s.total_expenses,
        s.expected_closing_cash,
        s.actual_closing_cash ?? "",
      ]),
    ];

    const csvContent = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sorath-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV report exported", "success");
  }

  function exportPdf() {
    if (!data) return;
    const doc = new jsPDF();
    let y = 16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("SORATH KHAJUR DOODH — Business Report", 14, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(
      `Period: ${formatBusinessDate(startDate)} to ${formatBusinessDate(endDate)}`,
      14,
      y
    );
    y += 10;

    const lines = [
      `Total Sales: Rs.${data.summary.total_sales}`,
      `Total Orders: ${data.summary.total_orders}`,
      `Cash Collection: Rs.${data.summary.cash_collection}`,
      `UPI Collection: Rs.${data.summary.upi_collection}`,
      `Total Expenses: Rs.${data.summary.total_expenses} (Cash: Rs.${data.summary.cash_expenses}, UPI: Rs.${data.summary.upi_expenses})`,
      `Net Sales After Expenses: Rs.${data.summary.net_sales_after_expenses}`,
    ];
    for (const l of lines) {
      doc.text(l, 14, y);
      y += 6;
    }

    y += 4;
    doc.setFont("helvetica", "bold");
    doc.text("Product-Wise Sales", 14, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    for (const p of data.productSales) {
      doc.text(`${p.product_name}: ${p.qty_sold} sold — Rs.${p.revenue}`, 14, y);
      y += 5.5;
    }

    doc.save(`sorath-report-${startDate}-to-${endDate}.pdf`);
    showToast("PDF report downloaded", "success");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
            Reports & Analytics
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Sales, expenses, session reconciliation & exports
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <FileSpreadsheet className="w-4 h-4" />
            CSV
          </Button>
          <Button variant="primary" size="sm" onClick={exportPdf}>
            <Download className="w-4 h-4" />
            PDF
          </Button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="card-minimal p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--color-surface-secondary)] self-start">
          <button
            type="button"
            onClick={() => applyPreset(0)}
            className="px-3.5 py-1.5 rounded-full bg-white text-[var(--color-text-primary)] font-medium cursor-pointer hover:bg-[#e5e7eb]/60"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => applyPreset(6)}
            className="px-3.5 py-1.5 rounded-full text-[var(--color-text-secondary)] font-medium cursor-pointer hover:text-[var(--color-text-primary)]"
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => applyPreset(29)}
            className="px-3.5 py-1.5 rounded-full text-[var(--color-text-secondary)] font-medium cursor-pointer hover:text-[var(--color-text-primary)]"
          >
            30 Days
          </button>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] font-medium focus:outline-none focus:border-[var(--color-accent-default)]"
          />
          <span className="text-[var(--color-text-secondary)] shrink-0">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] font-medium focus:outline-none focus:border-[var(--color-accent-default)]"
          />
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Total Sales"
          value={formatINR(data?.summary.total_sales ?? 0)}
          subtext={`${data?.summary.total_orders ?? 0} orders • ${
            data?.summary.total_items_sold ?? 0
          } cups/plates`}
          accent="brown"
        />
        <MetricCard
          label="Cash vs UPI"
          value={formatINR(data?.summary.cash_collection ?? 0)}
          subtext={`UPI: ${formatINR(data?.summary.upi_collection ?? 0)}`}
          accent="gold"
        />
        <MetricCard
          label="Total Expenses"
          value={formatINR(data?.summary.total_expenses ?? 0)}
          subtext={`Cash: ${formatINR(data?.summary.cash_expenses ?? 0)}`}
        />
        <MetricCard
          label="Net Sales After Exp"
          value={formatINR(data?.summary.net_sales_after_expenses ?? 0)}
          subtext="Revenue minus expenses"
          accent={
            (data?.summary.net_sales_after_expenses ?? 0) >= 0
              ? "success"
              : "danger"
          }
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Daily Sales Trend
          </h2>
          <SalesTrendChart data={data?.trend ?? []} />
        </div>
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Payment-Wise Collection
          </h2>
          <CashVsUpiChart
            cash={data?.summary.cash_collection ?? 0}
            upi={data?.summary.upi_collection ?? 0}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Product-Wise Sales
          </h2>
          <HorizontalBarList
            items={(data?.productSales ?? []).map((p) => ({
              label: p.product_name,
              value: p.revenue,
              sublabel: `${p.qty_sold} sold`,
            }))}
          />
        </div>
        <div className="card-minimal p-4 sm:p-5 space-y-3">
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Expense Category Breakdown
          </h2>
          <HorizontalBarList
            items={(data?.expenseByCategory ?? []).map((c) => ({
              label: c.category,
              value: c.total,
              sublabel: `${c.count} items`,
            }))}
            emptyLabel="No expenses in this period"
          />
        </div>
      </div>

      {/* Independent Session Reports Table */}
      <div className="card-minimal p-4 sm:p-5 space-y-3">
        <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
          Counter Session Reports
        </h2>
        {(data?.sessions ?? []).length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--color-text-secondary)]">
            No counter sessions in this date range.
          </div>
        ) : (
          <div className="space-y-2.5">
            {data!.sessions.map((s) => (
              <div
                key={s.session.id}
                className="p-3.5 rounded-[12px] bg-[var(--color-surface-secondary)] text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {formatBusinessDate(s.session.business_date)}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                      {s.session.id}
                    </span>
                    {s.late_entries_count > 0 && (
                      <Badge variant="warning">
                        {s.late_entries_count} Late Entry
                      </Badge>
                    )}
                  </div>
                  <Badge variant={s.session.status === "open" ? "success" : "default"}>
                    {s.session.status.toUpperCase()}
                  </Badge>
                </div>
                <div className="text-[var(--color-text-secondary)]">
                  {formatDateTimeIST(s.session.opened_at)} →{" "}
                  {s.session.closed_at
                    ? formatDateTimeIST(s.session.closed_at)
                    : "Active"}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-medium text-[var(--color-text-primary)] tabular-nums">
                  <div>Orders: {s.completed_orders}</div>
                  <div>Sales: {formatINR(s.net_sales)}</div>
                  <div>Expenses: {formatINR(s.total_expenses)}</div>
                  <div>Expected Cash: {formatINR(s.expected_closing_cash)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
