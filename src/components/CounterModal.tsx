"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, History, Play, Square } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { useToast } from "./ui/Toast";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatINR,
  getKolkataDateString,
} from "@/lib/datetime";
import type { CounterSession, SessionSummary } from "@/lib/types";

export function OpenCounterModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [openingCash, setOpeningCash] = useState("1000");
  const [businessDate, setBusinessDate] = useState(getKolkataDateString());
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setBusinessDate(getKolkataDateString());
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openingCash: Number(openingCash || 0),
          businessDate,
          openingNotes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 || data.code === "SESSION_ALREADY_OPEN") {
          showToast(data.error || "Counter is already open — synced.", "info");
          onSuccess();
          onClose();
          return;
        }
        throw new Error(data.error || "Failed to open counter");
      }
      showToast(`Counter opened for ${formatBusinessDate(businessDate)}`, "success");
      onSuccess();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error opening counter", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Open Counter Session"
      subtitle="Business Date is locked to the date the counter opens"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Business Date
          </label>
          <input
            type="date"
            value={businessDate}
            onChange={(e) => setBusinessDate(e.target.value)}
            required
            className="w-full px-4 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm font-medium text-[var(--color-text-primary)]"
          />
          <p className="text-[11px] text-[var(--color-text-secondary)] mt-1">
            Orders after midnight will stay on this Business Date until you manually close.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Opening Cash (₹)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={openingCash}
            onChange={(e) => setOpeningCash(e.target.value)}
            required
            className="w-full px-4 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-base font-semibold tabular-nums text-[var(--color-text-primary)]"
            placeholder="e.g. 1000"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Opening Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Evening shift started, drawer counted"
            className="w-full px-4 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm text-[var(--color-text-primary)]"
          />
        </div>

        <div className="flex gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} fullWidth>
            Cancel
          </Button>
          <Button type="submit" variant="gold" loading={loading} fullWidth>
            {!loading && <Play className="w-4 h-4" />}
            {loading ? "Opening..." : "Open Counter"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CloseCounterModal({
  open,
  onClose,
  summary,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  summary: SessionSummary | null;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [actualCash, setActualCash] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && summary) {
      setActualCash(String(summary.expected_closing_cash));
      setNotes("");
    }
  }, [open, summary]);

  if (!summary) return null;

  const actualNum = Number(actualCash || 0);
  const diff = actualNum - summary.expected_closing_cash;

  async function handleClose(e: React.FormEvent) {
    e.preventDefault();
    if (actualCash === "") {
      showToast("Please enter actual closing cash", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/sessions/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: summary?.session.id,
          actualClosingCash: Number(actualCash),
          closingNotes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to close counter");
      showToast("Counter session closed & report saved", "success");
      onSuccess();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error closing counter", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Close Counter Session"
      subtitle={`Session ${summary.session.id} • Business Date ${formatBusinessDate(
        summary.session.business_date
      )}`}
    >
      <form onSubmit={handleClose} className="space-y-4">
        <div className="bg-white rounded-[16px] border border-[var(--color-border-hairline)] p-4 space-y-2 text-xs">
          <div className="flex justify-between text-[var(--color-text-secondary)]">
            <span>Opened At</span>
            <span className="font-medium text-[var(--color-text-primary)]">
              {formatDateTimeIST(summary.session.opened_at)}
            </span>
          </div>
          <div className="flex justify-between text-[var(--color-text-secondary)]">
            <span>Closing At</span>
            <span className="font-medium text-[var(--color-text-primary)]">Now (IST)</span>
          </div>
          <div className="border-t border-[var(--color-border-hairline)] my-1.5" />
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">Total Orders</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {summary.completed_orders} completed
              {summary.cancelled_orders > 0
                ? ` (${summary.cancelled_orders} cancelled)`
                : ""}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">Opening Cash</span>
            <span className="font-medium tabular-nums">{formatINR(summary.session.opening_cash)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">Cash Sales</span>
            <span className="font-medium text-[var(--color-status-income)] tabular-nums">
              +{formatINR(summary.cash_sales)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">UPI Sales (Separate)</span>
            <span className="font-medium text-[#3b6ff5] tabular-nums">
              {formatINR(summary.upi_sales)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">Cash Expenses</span>
            <span className="font-medium text-[var(--color-status-expense)] tabular-nums">
              -{formatINR(summary.cash_expenses)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-secondary)]">Cash Refunds</span>
            <span className="font-medium text-[var(--color-status-expense)] tabular-nums">
              -{formatINR(summary.cash_refunds)}
            </span>
          </div>
          {(summary.cash_added > 0 || summary.cash_withdrawn > 0) && (
            <div className="flex justify-between">
              <span className="text-[var(--color-text-secondary)]">Net Cash Adjustments</span>
              <span className="font-medium tabular-nums">
                {formatINR(summary.cash_added - summary.cash_withdrawn)}
              </span>
            </div>
          )}
          <div className="border-t border-[var(--color-border-hairline)] pt-2 flex justify-between text-sm font-semibold text-[var(--color-text-primary)]">
            <span>Expected Closing Cash</span>
            <span className="tabular-nums">{formatINR(summary.expected_closing_cash)}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Actual Cash in Drawer (₹) *
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={actualCash}
            onChange={(e) => setActualCash(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-lg font-semibold tabular-nums text-[var(--color-text-primary)]"
          />
          {actualCash !== "" && (
            <div className="mt-2 flex items-center justify-between text-xs px-3.5 py-2 rounded-[12px] bg-white border border-[var(--color-border-hairline)]">
              <span className="font-medium text-[var(--color-text-secondary)]">Cash Difference:</span>
              {Math.abs(diff) < 0.01 ? (
                <Badge variant="success">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Matched (₹0)
                </Badge>
              ) : diff < 0 ? (
                <Badge variant="danger">
                  Short by {formatINR(Math.abs(diff))}
                </Badge>
              ) : (
                <Badge variant="warning">
                  Excess by {formatINR(diff)}
                </Badge>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Closing Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any notes for today's closing..."
            className="w-full px-4 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm text-[var(--color-text-primary)]"
          />
        </div>

        <div className="flex gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} fullWidth>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={loading} fullWidth>
            {!loading && <Square className="w-4 h-4" />}
            {loading ? "Closing..." : "Close Counter"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SessionRequiredModal({
  open,
  onClose,
  closedSessions,
  onStartNewSession,
  onSelectHistoricalSession,
}: {
  open: boolean;
  onClose: () => void;
  closedSessions: CounterSession[];
  onStartNewSession: () => void;
  onSelectHistoricalSession: (session: CounterSession, reason: string) => void;
}) {
  const [showHistorical, setShowHistorical] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setShowHistorical(false);
      setSelectedId(closedSessions[0]?.id ?? "");
      setReason("");
    }
  }, [open, closedSessions]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="No Active Counter Session"
      subtitle="Counter is currently closed. Start a new session or explicitly choose a previous closed session."
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-[16px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8] flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[var(--color-status-warning-text)] shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            New transactions always default to a <strong className="text-[var(--color-text-primary)]">New Counter Session</strong>.
            Closed sessions are never reopened automatically.
          </div>
        </div>

        {!showHistorical ? (
          <div className="space-y-2.5">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                onClose();
                onStartNewSession();
              }}
            >
              <Play className="w-4 h-4" />
              Start New Counter Session (Default)
            </Button>

            {closedSessions.length > 0 && (
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() => setShowHistorical(true)}
              >
                <History className="w-4 h-4" />
                Add Entry to Previous Closed Session
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3 bg-white p-4 rounded-[16px] border border-[var(--color-border-hairline)]">
            <div className="text-xs font-semibold text-[var(--color-text-primary)] uppercase tracking-wide">
              Select Previous Closed Session
            </div>
            <div className="max-h-48 overflow-y-auto space-y-2">
              {closedSessions.map((s) => (
                <label
                  key={s.id}
                  className={`flex items-start gap-3 p-3 rounded-[12px] border cursor-pointer transition-colors ${
                    selectedId === s.id
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent-default)]"
                      : "bg-[var(--color-surface-secondary)] border-[var(--color-border-hairline)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="histSession"
                    checked={selectedId === s.id}
                    onChange={() => setSelectedId(s.id)}
                    className="mt-1 accent-[var(--color-accent-default)]"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-semibold text-[var(--color-text-primary)] flex items-center justify-between gap-2">
                      <span>Business Date: {formatBusinessDate(s.business_date)}</span>
                      <span className="font-mono text-[10px] text-[var(--color-text-secondary)]">{s.id}</span>
                    </div>
                    <div className="text-[var(--color-text-secondary)] mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTimeIST(s.opened_at)} → {formatDateTimeIST(s.closed_at)}
                    </div>
                  </div>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Reason for Late Entry *
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Missed late-night parcel order"
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm text-[var(--color-text-primary)]"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowHistorical(false)}
                fullWidth
              >
                Back
              </Button>
              <Button
                type="button"
                variant="gold"
                disabled={!selectedId || !reason.trim()}
                onClick={() => {
                  const chosen = closedSessions.find((s) => s.id === selectedId);
                  if (chosen && reason.trim()) {
                    onSelectHistoricalSession(chosen, reason.trim());
                    onClose();
                  }
                }}
                fullWidth
              >
                Use Closed Session
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
