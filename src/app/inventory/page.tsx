"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Boxes, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { formatBusinessDate, formatDateTimeIST } from "@/lib/datetime";
import type { CounterSession, InventoryMovement, Product } from "@/lib/types";

export default function InventoryPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [closedSessions, setClosedSessions] = useState<CounterSession[]>([]);

  const [adjTarget, setAdjTarget] = useState<Product | null>(null);
  const [movementType, setMovementType] = useState<
    "stock_added" | "adjustment" | "return"
  >("stock_added");
  const [qtyChange, setQtyChange] = useState("");
  const [reason, setReason] = useState("");
  const [historicalSessionId, setHistoricalSessionId] = useState("");

  const loadData = useCallback(async () => {
    const [pRes, mRes, sRes] = await Promise.all([
      fetch("/api/products"),
      fetch("/api/inventory/movements?limit=60"),
      fetch("/api/sessions?status=closed"),
    ]);
    const pJson = await pRes.json();
    const mJson = await mRes.json();
    const sJson = await sRes.json();
    setProducts(pJson.products ?? []);
    setMovements(mJson.movements ?? []);
    setClosedSessions(sJson.sessions ?? []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjTarget) return;
    try {
      const res = await fetch("/api/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: adjTarget.id,
          movementType,
          quantityChange: Number(qtyChange),
          reason,
          historicalSessionId: historicalSessionId || undefined,
          lateEntryReason: historicalSessionId ? reason : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to adjust stock");
      showToast(`Stock updated for ${adjTarget.name}`, "success");
      setAdjTarget(null);
      setQtyChange("");
      setReason("");
      setHistoricalSessionId("");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
          Finished Product Inventory
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Automatic order deductions, cancellation returns & manual adjustments
        </p>
      </div>

      {/* Product Stock Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {products.map((p) => {
          const isLow = p.current_stock <= p.low_stock_threshold;
          return (
            <div
              key={p.id}
              className={`card-minimal p-4 space-y-3 ${
                isLow ? "border-[#fde6b8]" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={p.image_url || "/products/khajur-doodh.jpg"}
                    alt={p.name}
                    className="w-11 h-11 rounded-[12px] object-cover border border-[var(--color-border-hairline)] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                      Opening: {p.opening_stock} • Alert ≤ {p.low_stock_threshold}
                    </div>
                  </div>
                </div>
                <Badge
                  variant={
                    p.current_stock === 0
                      ? "danger"
                      : isLow
                      ? "warning"
                      : "success"
                  }
                >
                  {p.current_stock} units
                </Badge>
              </div>

              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setAdjTarget(p);
                  setMovementType("stock_added");
                  setQtyChange("10");
                  setReason("");
                  setHistoricalSessionId("");
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add / Adjust Stock
              </Button>
            </div>
          );
        })}
      </div>

      {/* Stock Movement History */}
      <div className="card-minimal p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--color-surface-secondary)] flex items-center justify-center">
            <Boxes className="w-4 h-4 text-[var(--color-text-primary)]" />
          </div>
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Stock Movement History
          </h2>
        </div>

        <div className="space-y-2">
          {movements.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-3 p-3 rounded-[12px] bg-[var(--color-surface-secondary)] text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {m.product_name}
                  </span>
                  <Badge variant="default">{m.movement_type}</Badge>
                  {m.is_late_entry === 1 && (
                    <Badge variant="warning">Late Entry</Badge>
                  )}
                </div>
                <div className="text-[var(--color-text-secondary)] mt-0.5">{m.reason}</div>
                <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                  {formatDateTimeIST(m.created_at)}
                  {m.business_date
                    ? ` • Biz Date: ${formatBusinessDate(m.business_date)}`
                    : ""}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-semibold text-sm inline-flex items-center gap-0.5 tabular-nums ${
                    m.quantity_change >= 0
                      ? "text-[var(--color-status-income)]"
                      : "text-[var(--color-status-expense)]"
                  }`}
                >
                  {m.quantity_change >= 0 ? (
                    <ArrowUp className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDown className="w-3.5 h-3.5" />
                  )}
                  {m.quantity_change > 0
                    ? `+${m.quantity_change}`
                    : m.quantity_change}
                </div>
                <div className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                  {m.stock_before} →{" "}
                  <strong className="text-[var(--color-text-primary)]">
                    {m.stock_after}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(adjTarget)}
        onClose={() => setAdjTarget(null)}
        title={`Adjust Stock — ${adjTarget?.name ?? ""}`}
        subtitle={`Current stock: ${adjTarget?.current_stock ?? 0} units`}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Movement Type
            </label>
            <Select
              value={movementType}
              onChange={(v) =>
                setMovementType(v as "stock_added" | "adjustment" | "return")
              }
              options={[
                { value: "stock_added", label: "Stock Added (+)" },
                { value: "adjustment", label: "Manual Adjustment (+ or -)" },
                { value: "return", label: "Returned Stock (+)" },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Quantity Change (use negative e.g. -2 to reduce) *
            </label>
            <input
              type="number"
              required
              value={qtyChange}
              onChange={(e) => setQtyChange(e.target.value)}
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
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Fresh batch prepared / Spoilage"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          {closedSessions.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Optional: Assign as Late Entry to Closed Session
              </label>
              <Select
                value={historicalSessionId}
                onChange={setHistoricalSessionId}
                options={[
                  { value: "", label: "Current / General Stock" },
                  ...closedSessions.map((s) => ({
                    value: s.id,
                    label: `${formatBusinessDate(s.business_date)} (${s.id})`,
                  })),
                ]}
              />
            </div>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjTarget(null)}
              fullWidth
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth>
              Update Stock
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
