"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Filter,
  RotateCcw,
  Trash2,
  XCircle,
  Banknote,
  Smartphone,
} from "lucide-react";
import { exportOrdersToExcel } from "@/lib/excel-export";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { ReceiptModal } from "@/components/ReceiptModal";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatINR,
} from "@/lib/datetime";
import type { CounterSession, Order, PaymentMethod } from "@/lib/types";

export default function OrderHistoryPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [sessions, setSessions] = useState<CounterSession[]>([]);
  const [loading, setLoading] = useState(true);

  const [businessDate, setBusinessDate] = useState("");
  const [calendarDate, setCalendarDate] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"" | PaymentMethod>("");
  const [status, setStatus] = useState<"" | "completed" | "cancelled">("");
  const [createdBy, setCreatedBy] = useState<"" | "Jeel" | "Meet">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("Customer cancelled");
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>("Cash");
  const [refundReason, setRefundReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (businessDate) sp.set("businessDate", businessDate);
      if (calendarDate) sp.set("calendarDate", calendarDate);
      if (sessionId) sp.set("sessionId", sessionId);
      if (paymentMethod) sp.set("paymentMethod", paymentMethod);
      if (status) sp.set("status", status);
      if (createdBy) sp.set("createdBy", createdBy);
      if (startDate && endDate) {
        sp.set("startDate", startDate);
        sp.set("endDate", endDate);
      }

      const [ordRes, sesRes] = await Promise.all([
        fetch(`/api/orders?${sp.toString()}`),
        fetch("/api/sessions"),
      ]);
      const ordJson = await ordRes.json();
      const sesJson = await sesRes.json();
      setOrders(ordJson.orders ?? []);
      setSessions(sesJson.sessions ?? []);
    } finally {
      setLoading(false);
    }
  }, [businessDate, calendarDate, sessionId, paymentMethod, status, createdBy, startDate, endDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleCancelOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      const res = await fetch(`/api/orders/${cancelTarget.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to cancel order");
      showToast(`Order ${cancelTarget.id} cancelled & stock restored`, "success");
      setCancelTarget(null);
      loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  async function handleRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      const res = await fetch(`/api/orders/${refundTarget.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(refundAmount),
          method: refundMethod,
          reason: refundReason || "Customer refund",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record refund");
      showToast(`Refund recorded for ${refundTarget.id}`, "success");
      setRefundTarget(null);
      loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  async function handleDeleteOrder() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/orders/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Deleted from Order History" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete order");
      showToast(`Order ${deleteTarget.id} deleted`, "success");
      setDeleteTarget(null);
      loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setBusinessDate("");
    setCalendarDate("");
    setSessionId("");
    setPaymentMethod("");
    setStatus("");
    setCreatedBy("");
    setStartDate("");
    setEndDate("");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
            Order History
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {orders.length} order{orders.length === 1 ? "" : "s"} found • Cancelled
            orders are preserved
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            disabled={orders.length === 0}
            onClick={() => {
              exportOrdersToExcel(orders);
              showToast(`Exported ${orders.length} orders to Excel`, "success");
            }}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters((v) => !v)}
          >
            <Filter className="w-4 h-4" />
            Filters
          </Button>
        </div>
      </div>

      {/* Separate Clean Segmented Filter Bars */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[var(--color-border-hairline)]">
          {(["", "Cash", "UPI"] as const).map((pm) => (
            <button
              key={pm || "all-pm"}
              type="button"
              onClick={() => setPaymentMethod(pm)}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                paymentMethod === pm
                  ? "bg-[var(--color-action-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {pm || "All"}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[var(--color-border-hairline)]">
          {(["", "completed", "cancelled"] as const).map((st) => (
            <button
              key={st || "all-st"}
              type="button"
              onClick={() => setStatus(st)}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                status === st
                  ? "bg-[var(--color-accent-default)] text-white"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {st ? st.charAt(0).toUpperCase() + st.slice(1) : "All Status"}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[var(--color-border-hairline)]">
          {(["", "Jeel", "Meet"] as const).map((u) => (
            <button
              key={u || "all-u"}
              type="button"
              onClick={() => setCreatedBy(u)}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                createdBy === u
                  ? "bg-[var(--color-action-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {u || "All Users"}
            </button>
          ))}
        </div>
      </div>

      {showFilters && (
        <div className="card-minimal p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-medium text-[var(--color-text-secondary)] mb-1">
              Business Date
            </label>
            <input
              type="date"
              value={businessDate}
              onChange={(e) => setBusinessDate(e.target.value)}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] focus:outline-none focus:border-[var(--color-accent-default)]"
            />
          </div>
          <div>
            <label className="block font-medium text-[var(--color-text-secondary)] mb-1">
              Calendar Date
            </label>
            <input
              type="date"
              value={calendarDate}
              onChange={(e) => setCalendarDate(e.target.value)}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] focus:outline-none focus:border-[var(--color-accent-default)]"
            />
          </div>
          <div>
            <label className="block font-medium text-[var(--color-text-secondary)] mb-1">
              Counter Session
            </label>
            <Select
              value={sessionId}
              onChange={setSessionId}
              options={[
                { value: "", label: "All Sessions" },
                ...sessions.map((s) => ({
                  value: s.id,
                  label: `${formatBusinessDate(s.business_date)} (${s.id})`,
                })),
              ]}
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block font-medium text-[var(--color-text-secondary)] mb-1">
                From / To
              </label>
              <div className="flex gap-1">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-1/2 min-h-[40px] px-2 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)]"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-1/2 min-h-[40px] px-2 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)]"
                />
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          </div>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
          Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="py-12 text-center card-minimal text-sm text-[var(--color-text-secondary)]">
          No orders match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="card-minimal p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                      {order.id}
                    </span>
                    <Badge
                      variant={order.status === "completed" ? "success" : "danger"}
                    >
                      {order.status.toUpperCase()}
                    </Badge>
                    <Badge variant={order.payment_method === "Cash" ? "brown" : "gold"}>
                      {order.payment_method === "Cash" ? (
                        <Banknote className="w-3 h-3" />
                      ) : (
                        <Smartphone className="w-3 h-3" />
                      )}
                      {order.payment_method}
                    </Badge>
                    {order.is_late_entry === 1 && (
                      <Badge variant="warning">Late Entry</Badge>
                    )}
                    {order.total === 0 && order.status === "completed" && (
                      <Badge variant="info">Free Order</Badge>
                    )}
                    {order.created_by && (
                      <Badge variant="default">By {order.created_by}</Badge>
                    )}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)] mt-1">
                    Business Date:{" "}
                    <strong className="text-[var(--color-text-primary)]">
                      {formatBusinessDate(order.business_date)}
                    </strong>{" "}
                    • {formatDateTimeIST(order.created_at)}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--color-text-secondary)]">
                    Session: {order.counter_session_id}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-semibold text-[var(--color-text-primary)] tabular-nums">
                    {formatINR(order.total)}
                  </div>
                  {order.refund_amount > 0 && (
                    <div className="text-[11px] font-medium text-[var(--color-status-expense)] tabular-nums">
                      Refunded: {formatINR(order.refund_amount)} ({order.refund_method})
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[var(--color-surface-secondary)] rounded-[12px] p-3 space-y-1">
                {(order.items ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between text-xs text-[var(--color-text-primary)]"
                  >
                    <span>
                      {item.product_name} × <strong>{item.quantity}</strong>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatINR(item.line_total)}
                    </span>
                  </div>
                ))}
                {order.discount > 0 && (
                  <div className="flex justify-between text-xs text-[var(--color-status-income)] pt-1 border-t border-[var(--color-border-hairline)]">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatINR(order.discount)}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReceiptOrder(order)}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Receipt & PDF
                </Button>
                {order.status === "completed" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRefundTarget(order);
                        setRefundAmount(String(order.total));
                        setRefundMethod(order.payment_method);
                        setRefundReason("");
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Refund
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-[var(--color-status-expense)] border-[#fac6c8]"
                      onClick={() => {
                        setCancelTarget(order);
                        setCancelReason("Customer cancelled");
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel Order
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="text-[var(--color-status-expense)] border-[#fac6c8] ml-auto"
                  onClick={() => setDeleteTarget(order)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
      />

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Order & Restore Stock"
        subtitle={cancelTarget?.id}
      >
        <form onSubmit={handleCancelOrder} className="space-y-4">
          <p className="text-xs text-[var(--color-text-secondary)]">
            Cancelling keeps this order in history, restores finished product stock,
            and records a refund of{" "}
            <strong className="text-[var(--color-text-primary)]">
              {formatINR(cancelTarget?.total ?? 0)}
            </strong>{" "}
            via <strong>{cancelTarget?.payment_method}</strong>.
          </p>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Cancellation Reason *
            </label>
            <input
              type="text"
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelTarget(null)}
              fullWidth
            >
              Keep Order
            </Button>
            <Button type="submit" variant="danger" fullWidth>
              Confirm Cancel
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Record Refund"
        subtitle={refundTarget?.id}
      >
        <form onSubmit={handleRefund} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Refund Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              max={refundTarget?.total ?? 0}
              required
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-base font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Refund Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["Cash", "UPI"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRefundMethod(m)}
                  className={`py-2.5 rounded-full border text-sm font-semibold cursor-pointer ${
                    refundMethod === m
                      ? "bg-[var(--color-action-primary)] text-white border-[var(--color-action-primary)]"
                      : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Reason *
            </label>
            <input
              type="text"
              required
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="e.g. Partial refund"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefundTarget(null)}
              fullWidth
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth>
              Save Refund
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Order?"
        subtitle={deleteTarget?.id}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            This will remove order{" "}
            <strong className="font-mono text-[var(--color-text-primary)]">
              {deleteTarget?.id}
            </strong>{" "}
            ({formatINR(deleteTarget?.total ?? 0)}) from Order History
            {deleteTarget?.status === "completed"
              ? " and restore its product stock"
              : ""}
            . An audit log entry will be kept.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              fullWidth
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={handleDeleteOrder}
              fullWidth
            >
              <Trash2 className="w-4 h-4" />
              {deleting ? "Deleting..." : "Delete Order"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
