"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Play,
  Square,
  FileCheck2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  CloseCounterModal,
  OpenCounterModal,
  SessionRequiredModal,
} from "@/components/CounterModal";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatDuration,
  formatINR,
} from "@/lib/datetime";
import type { CounterSession, SessionSummary } from "@/lib/types";

export default function CounterPage() {
  const { showToast } = useToast();
  const [activeSummary, setActiveSummary] = useState<SessionSummary | null>(null);
  const [sessions, setSessions] = useState<CounterSession[]>([]);
  const [selectedSummary, setSelectedSummary] = useState<SessionSummary | null>(
    null
  );

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<"cash_added" | "cash_withdrawn">(
    "cash_added"
  );
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [historicalTarget, setHistoricalTarget] = useState<{
    session: CounterSession;
    reason: string;
  } | null>(null);
  const [sessionRequiredOpen, setSessionRequiredOpen] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/sessions");
    const json = await res.json();
    setActiveSummary(json.activeSummary ?? null);
    setSessions(json.sessions ?? []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function viewSessionReport(id: string) {
    const res = await fetch(`/api/sessions/${id}`);
    const json = await res.json();
    setSelectedSummary(json.summary ?? null);
  }

  async function handleCashAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSummary && !historicalTarget) {
      setSessionRequiredOpen(true);
      return;
    }
    try {
      const res = await fetch("/api/cash-adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adjustmentType: adjType,
          amount: Number(adjAmount),
          reason: adjReason,
          historicalSessionId: historicalTarget?.session.id,
          lateEntryReason: historicalTarget?.reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "NO_OPEN_SESSION") {
          setSessionRequiredOpen(true);
          return;
        }
        throw new Error(data.error || "Failed to save cash adjustment");
      }
      showToast("Cash adjustment recorded", "success");
      setAdjOpen(false);
      setAdjAmount("");
      setAdjReason("");
      setHistoricalTarget(null);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  const closedSessions = sessions.filter((s) => s.status === "closed");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
            Cash Counter & Sessions
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Flexible business hours • Manual open & close • Cash reconciliation
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setHistoricalTarget(null);
              setAdjOpen(true);
            }}
          >
            Cash Adjust
          </Button>
          {activeSummary ? (
            <Button variant="danger" size="sm" onClick={() => setCloseModal(true)}>
              <Square className="w-4 h-4" />
              Close Counter
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={() => setOpenModal(true)}>
              <Play className="w-4 h-4" />
              Open Counter
            </Button>
          )}
        </div>
      </div>

      {/* Active Session Card */}
      {activeSummary ? (
        <div className="rounded-[16px] bg-[var(--color-surface-inverse)] border border-[var(--color-border-inverse)] text-[var(--color-text-on-inverse)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="success">ACTIVE SESSION</Badge>
                <span className="font-mono text-xs text-[var(--color-text-on-inverse-secondary)]">
                  {activeSummary.session.id}
                </span>
              </div>
              <div className="text-base font-semibold text-white mt-1.5">
                Business Date: {formatBusinessDate(activeSummary.session.business_date)}
              </div>
              <div className="text-xs text-[var(--color-text-on-inverse-secondary)] flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5" />
                Opened {formatDateTimeIST(activeSummary.session.opened_at)} (
                {formatDuration(activeSummary.session.opened_at)})
              </div>
            </div>
            <div className="bg-[#2a2b2e] px-4 py-2.5 rounded-[14px] text-right">
              <div className="text-[11px] font-medium text-[var(--color-text-on-inverse-secondary)]">
                Expected Drawer Cash
              </div>
              <div className="text-xl font-semibold text-white tabular-nums">
                {formatINR(activeSummary.expected_closing_cash)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-[12px] bg-[#2a2b2e]">
              <div className="text-[var(--color-text-on-inverse-secondary)]">Opening Cash</div>
              <div className="font-semibold text-sm text-white tabular-nums mt-0.5">
                {formatINR(activeSummary.session.opening_cash)}
              </div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#2a2b2e]">
              <div className="text-[var(--color-text-on-inverse-secondary)]">+ Cash Sales</div>
              <div className="font-semibold text-sm text-[var(--color-status-income)] tabular-nums mt-0.5">
                {formatINR(activeSummary.cash_sales)}
              </div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#2a2b2e]">
              <div className="text-[var(--color-text-on-inverse-secondary)]">- Cash Exp & Refunds</div>
              <div className="font-semibold text-sm text-[var(--color-status-expense)] tabular-nums mt-0.5">
                {formatINR(
                  activeSummary.cash_expenses + activeSummary.cash_refunds
                )}
              </div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#2a2b2e]">
              <div className="text-[var(--color-text-on-inverse-secondary)]">UPI Sales (Separate)</div>
              <div className="font-semibold text-sm text-[var(--color-accent-default)] tabular-nums mt-0.5">
                {formatINR(activeSummary.upi_sales)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card-minimal p-6 text-center space-y-3">
          <div className="font-semibold text-base text-[var(--color-text-primary)]">
            Counter is Currently Closed
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto">
            Open a new counter session to start billing. Midnight never resets or
            closes a session automatically.
          </p>
          <Button variant="gold" onClick={() => setOpenModal(true)}>
            <Play className="w-4 h-4" />
            Open Counter Session
          </Button>
        </div>
      )}

      {/* Session History */}
      <div className="space-y-3">
        <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
          All Counter Sessions ({sessions.length})
        </h2>
        {sessions.length === 0 ? (
          <div className="py-10 text-center card-minimal text-xs text-[var(--color-text-secondary)]">
            No counter sessions yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="card-minimal p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[var(--color-text-primary)]">
                      {formatBusinessDate(s.business_date)}
                    </span>
                    <Badge variant={s.status === "open" ? "success" : "default"}>
                      {s.status.toUpperCase()}
                    </Badge>
                    {s.has_late_adjustments === 1 && (
                      <Badge variant="warning">Late Adjustments</Badge>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--color-text-secondary)] mt-0.5">
                    {s.id}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                    {formatDateTimeIST(s.opened_at)} →{" "}
                    {s.closed_at ? formatDateTimeIST(s.closed_at) : "Active"}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {s.status === "closed" && s.cash_difference !== null && (
                    <div className="text-right text-xs">
                      <div className="text-[var(--color-text-secondary)]">Actual / Expected</div>
                      <div className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                        {formatINR(s.actual_closing_cash ?? 0)} /{" "}
                        {formatINR(s.expected_closing_cash ?? 0)}
                      </div>
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => viewSessionReport(s.id)}
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Report
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <OpenCounterModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onSuccess={loadData}
      />
      <CloseCounterModal
        open={closeModal}
        onClose={() => setCloseModal(false)}
        summary={activeSummary}
        onSuccess={loadData}
      />

      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Cash Drawer Adjustment"
        subtitle="Record cash added to or withdrawn from the counter"
      >
        <form onSubmit={handleCashAdjustment} className="space-y-4">
          {historicalTarget && (
            <div className="p-3 rounded-[12px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8] text-xs font-medium text-[var(--color-status-warning-text)]">
              Late Entry – Added to Previous Closed Session (
              {historicalTarget.session.id})
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setAdjType("cash_added")}
              className={`py-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                adjType === "cash_added"
                  ? "bg-[var(--color-status-income)] text-white border-[var(--color-status-income)]"
                  : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)]"
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" /> Cash Added
            </button>
            <button
              type="button"
              onClick={() => setAdjType("cash_withdrawn")}
              className={`py-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                adjType === "cash_withdrawn"
                  ? "bg-[var(--color-status-expense)] text-white border-[var(--color-status-expense)]"
                  : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)]"
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" /> Cash Withdrawn
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Amount (₹) *
            </label>
            <input
              type="number"
              min="1"
              required
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-base font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Reason *
            </label>
            <input
              type="text"
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Change notes added / Owner withdrawal"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjOpen(false)}
              fullWidth
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth>
              Save Adjustment
            </Button>
          </div>
        </form>
      </Modal>

      <SessionRequiredModal
        open={sessionRequiredOpen}
        onClose={() => setSessionRequiredOpen(false)}
        closedSessions={closedSessions}
        onStartNewSession={() => setOpenModal(true)}
        onSelectHistoricalSession={(session, reason) => {
          setHistoricalTarget({ session, reason });
          setAdjOpen(true);
        }}
      />

      {/* Independent Session Report Modal */}
      <Modal
        open={Boolean(selectedSummary)}
        onClose={() => setSelectedSummary(null)}
        title="Session Report"
        subtitle={
          selectedSummary
            ? `${selectedSummary.session.id} • ${formatBusinessDate(
                selectedSummary.session.business_date
              )}`
            : ""
        }
      >
        {selectedSummary && (
          <div className="space-y-4 text-xs">
            {selectedSummary.late_entries_count > 0 && (
              <div className="p-3 rounded-[12px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8] font-medium text-[var(--color-status-warning-text)]">
                Updated Report: Includes {selectedSummary.late_entries_count} Late
                Entry adjustment(s). Original closing snapshot is preserved below.
              </div>
            )}

            <div className="bg-white rounded-[16px] border border-[var(--color-border-hairline)] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Opened</span>
                <span className="font-medium">
                  {formatDateTimeIST(selectedSummary.session.opened_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Closed</span>
                <span className="font-medium">
                  {selectedSummary.session.closed_at
                    ? formatDateTimeIST(selectedSummary.session.closed_at)
                    : "Still Open"}
                </span>
              </div>
              <div className="border-t border-[var(--color-border-hairline)] my-1" />
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Orders</span>
                <span className="font-semibold">
                  {selectedSummary.completed_orders} completed /{" "}
                  {selectedSummary.cancelled_orders} cancelled
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Net Sales (Cash + UPI)</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(selectedSummary.net_sales)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Cash Sales / UPI Sales</span>
                <span className="font-medium tabular-nums">
                  {formatINR(selectedSummary.cash_sales)} /{" "}
                  {formatINR(selectedSummary.upi_sales)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Cash Expenses / UPI Expenses</span>
                <span className="font-medium tabular-nums">
                  {formatINR(selectedSummary.cash_expenses)} /{" "}
                  {formatINR(selectedSummary.upi_expenses)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Cash Refunds</span>
                <span className="font-medium tabular-nums">
                  {formatINR(selectedSummary.cash_refunds)}
                </span>
              </div>
              <div className="border-t border-[var(--color-border-hairline)] my-1" />
              <div className="flex justify-between font-semibold text-[var(--color-text-primary)]">
                <span>Expected Closing Cash</span>
                <span className="tabular-nums">{formatINR(selectedSummary.expected_closing_cash)}</span>
              </div>
              {selectedSummary.actual_closing_cash !== null && (
                <>
                  <div className="flex justify-between font-semibold">
                    <span>Actual Closing Cash</span>
                    <span className="tabular-nums">{formatINR(selectedSummary.actual_closing_cash)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="font-medium">Reconciliation</span>
                    <Badge
                      variant={
                        selectedSummary.reconciliation_status === "matched"
                          ? "success"
                          : selectedSummary.reconciliation_status === "short"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {selectedSummary.reconciliation_status.toUpperCase()} (
                      {formatINR(selectedSummary.cash_difference ?? 0)})
                    </Badge>
                  </div>
                </>
              )}
            </div>

            {selectedSummary.original_closing_report &&
              selectedSummary.late_entries_count > 0 && (
                <div className="bg-[var(--color-surface-secondary)] rounded-[14px] p-3.5 space-y-1.5">
                  <div className="font-semibold text-[var(--color-text-primary)]">
                    Original Closing Snapshot (Preserved)
                  </div>
                  <div className="flex justify-between text-[var(--color-text-secondary)]">
                    <span>Original Orders:</span>
                    <span>
                      {String(
                        selectedSummary.original_closing_report.completed_orders ?? 0
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--color-text-secondary)]">
                    <span>Original Expected Cash:</span>
                    <span className="tabular-nums">
                      {formatINR(
                        Number(
                          selectedSummary.original_closing_report
                            .expected_closing_cash ?? 0
                        )
                      )}
                    </span>
                  </div>
                </div>
              )}
          </div>
        )}
      </Modal>
    </div>
  );
}
