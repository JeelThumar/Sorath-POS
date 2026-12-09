"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  History,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import {
  OpenCounterModal,
  SessionRequiredModal,
} from "@/components/CounterModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { formatBusinessDate, formatINR } from "@/lib/datetime";
import type { CounterSession, Order, PaymentMethod, Product } from "@/lib/types";

interface CartLine {
  product: Product;
  quantity: number;
}

const CART_STORAGE_KEY = "sorath_pos_unsaved_cart_v1";

export default function NewOrderPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [activeSession, setActiveSession] = useState<CounterSession | null>(null);
  const [closedSessions, setClosedSessions] = useState<CounterSession[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [discount, setDiscount] = useState<string>("0");
  const [isFreeOrder, setIsFreeOrder] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [submitting, setSubmitting] = useState(false);

  // Historical closed session mode
  const [historicalTarget, setHistoricalTarget] = useState<{
    session: CounterSession;
    reason: string;
  } | null>(null);

  const [sessionRequiredOpen, setSessionRequiredOpen] = useState(false);
  const [openCounterOpen, setOpenCounterOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const loadData = useCallback(async () => {
    const [prodRes, sesRes] = await Promise.all([
      fetch("/api/products"),
      fetch("/api/sessions"),
    ]);
    const prodJson = await prodRes.json();
    const sesJson = await sesRes.json();
    setProducts(prodJson.products ?? []);
    setActiveSession(sesJson.activeSession ?? null);
    setClosedSessions(
      (sesJson.sessions ?? []).filter((s: CounterSession) => s.status === "closed")
    );
  }, []);

  useEffect(() => {
    loadData();
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setCart(parsed.cart ?? {});
          if (parsed.discount) setDiscount(String(parsed.discount));
          if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);
        }
      }
    } catch {
      // ignore
    }
  }, [loadData]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ cart, discount, paymentMethod })
      );
    } catch {
      // ignore
    }
  }, [cart, discount, paymentMethod]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active === 1 && p.is_archived === 0),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeProducts.forEach((p) => {
      if (p.category_name) set.add(p.category_name);
    });
    return ["All", ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "All") return activeProducts;
    return activeProducts.filter((p) => p.category_name === selectedCategory);
  }, [activeProducts, selectedCategory]);

  const cartLines: CartLine[] = useMemo(() => {
    const map = new Map(activeProducts.map((p) => [p.id, p]));
    const lines: CartLine[] = [];
    for (const [idStr, qty] of Object.entries(cart)) {
      const p = map.get(Number(idStr));
      if (p && qty > 0) {
        lines.push({ product: p, quantity: qty });
      }
    }
    return lines;
  }, [cart, activeProducts]);

  const subtotal = useMemo(
    () =>
      cartLines.reduce(
        (sum, l) => sum + Number(l.product.selling_price) * l.quantity,
        0
      ),
    [cartLines]
  );

  const discountNum = isFreeOrder
    ? subtotal
    : Math.max(0, Math.min(subtotal, Number(discount || 0)));
  const total = Math.max(0, subtotal - discountNum);
  const totalQty = cartLines.reduce((s, l) => s + l.quantity, 0);

  function addItem(product: Product) {
    const current = cart[product.id] ?? 0;
    if (current + 1 > product.current_stock) {
      showToast(
        `Only ${product.current_stock} ${product.name} in stock`,
        "error"
      );
      return;
    }
    setCart((prev) => ({ ...prev, [product.id]: current + 1 }));
  }

  function updateQty(productId: number, delta: number) {
    setCart((prev) => {
      const next = (prev[productId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      const prod = activeProducts.find((p) => p.id === productId);
      if (prod && next > prod.current_stock) {
        showToast(`Only ${prod.current_stock} in stock`, "error");
        return prev;
      }
      return { ...prev, [productId]: next };
    });
  }

  function clearCart() {
    setCart({});
    setDiscount("0");
    setIsFreeOrder(false);
  }

  async function handleCheckout() {
    if (cartLines.length === 0 || submitting) return;

    if (!activeSession && !historicalTarget) {
      setSessionRequiredOpen(true);
      return;
    }

    setSubmitting(true);
    const clientRequestId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartLines.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
          })),
          discount: discountNum,
          isFreeOrder,
          paymentMethod,
          clientRequestId,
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
        throw new Error(data.error || "Failed to complete order");
      }

      setCompletedOrder(data.order);
      clearCart();
      setHistoricalTarget(null);
      localStorage.removeItem(CART_STORAGE_KEY);
      showToast(`Order ${data.order.id} completed!`, "success");
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Checkout failed", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top POS Bar */}
      <div className="card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <img
            src="/brand/sorath-logo.jpg"
            alt="SORATH"
            className="w-10 h-10 rounded-xl object-cover border border-[var(--color-border-hairline)]"
          />
          <div>
            <h1 className="font-semibold text-base sm:text-lg text-[var(--color-text-primary)] tracking-tight">
              New Order POS
            </h1>
            <div className="text-xs text-[var(--color-text-secondary)]">
              {activeSession ? (
                <span>
                  Business Date:{" "}
                  <strong className="text-[var(--color-text-primary)]">
                    {formatBusinessDate(activeSession.business_date)}
                  </strong>{" "}
                  • <span className="text-[var(--color-status-income)] font-medium">Open</span>
                </span>
              ) : historicalTarget ? (
                <span className="text-[var(--color-status-warning-text)] font-medium">
                  Late Entry → {formatBusinessDate(historicalTarget.session.business_date)}
                </span>
              ) : (
                <span className="text-[var(--color-status-expense)] font-medium">
                  Counter Closed — Tap Complete or Open Counter
                </span>
              )}
            </div>
          </div>
        </div>

        {!activeSession && (
          <Button size="sm" variant="primary" onClick={() => setSessionRequiredOpen(true)}>
            {historicalTarget ? "Change Session" : "Session Options"}
          </Button>
        )}
      </div>

      {historicalTarget && (
        <div className="p-3 rounded-2xl bg-[#FDF3E3] border border-[#F5D6A7] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#B4690E] font-semibold">
            <History className="w-4 h-4 shrink-0" />
            <span>
              Late Entry – Added to Previous Closed Session (
              {historicalTarget.session.id} • Reason: {historicalTarget.reason})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHistoricalTarget(null)}
            className="p-1 rounded-lg hover:bg-[#F5D6A7]/50 text-[#B4690E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
              selectedCategory === cat
                ? "bg-[var(--color-action-primary)] text-white border-[var(--color-action-primary)]"
                : "bg-white text-[var(--color-text-secondary)] border-[var(--color-border-hairline)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Split: Product Grid + Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Product Grid */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredProducts.map((p) => {
            const inCartQty = cart[p.id] ?? 0;
            const outOfStock = p.current_stock <= 0;
            return (
              <div
                key={p.id}
                className={`bg-white rounded-[16px] border overflow-hidden flex flex-col transition-all duration-150 ${
                  inCartQty > 0
                    ? "border-[var(--color-accent-default)] ring-2 ring-[var(--color-accent-default)]/20"
                    : "border-[var(--color-border-hairline)]"
                } ${outOfStock ? "opacity-55" : ""}`}
              >
                <div className="relative h-28 sm:h-32 bg-[var(--color-surface-secondary)]">
                  <img
                    src={p.image_url || "/products/khajur-doodh.jpg"}
                    alt={p.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 right-2">
                    <Badge variant={outOfStock ? "danger" : "default"}>
                      {outOfStock ? "Out" : `${p.current_stock} left`}
                    </Badge>
                  </div>
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-semibold text-sm text-[var(--color-text-primary)] leading-snug">
                      {p.name}
                    </div>
                    <div className="text-base font-semibold text-[var(--color-accent-default)] tabular-nums mt-0.5">
                      {formatINR(p.selling_price)}
                    </div>
                  </div>

                  {inCartQty === 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      disabled={outOfStock}
                      onClick={() => addItem(p)}
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between bg-[var(--color-action-primary)] text-white rounded-full p-1">
                      <button
                        type="button"
                        onClick={() => updateQty(p.id, -1)}
                        className="w-8 h-8 rounded-full bg-[#2a2b2e] flex items-center justify-center cursor-pointer active:scale-95"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-semibold text-sm px-2 tabular-nums">{inCartQty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(p.id, 1)}
                        className="w-8 h-8 rounded-full bg-[var(--color-accent-default)] text-white flex items-center justify-center cursor-pointer active:scale-95"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Cart & Checkout Panel */}
        <div className="lg:col-span-5 card-minimal p-4 sm:p-5 space-y-4 lg:sticky lg:top-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[var(--color-accent-default)]" />
              <h2 className="font-semibold text-base text-[var(--color-text-primary)]">
                Current Order ({totalQty})
              </h2>
            </div>
            {cartLines.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-[var(--color-status-expense)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>

          {cartLines.length === 0 ? (
            <div className="py-10 text-center space-y-1 bg-[var(--color-surface-secondary)] rounded-[14px] border border-dashed border-[var(--color-border-hairline)]">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">Cart is empty</p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Tap any product card to add to the order
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {cartLines.map((line) => (
                <div
                  key={line.product.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[12px] bg-[var(--color-surface-secondary)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm text-[var(--color-text-primary)] truncate">
                      {line.product.name}
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                      {formatINR(line.product.selling_price)} × {line.quantity} ={" "}
                      <strong className="text-[var(--color-text-primary)]">
                        {formatINR(line.product.selling_price * line.quantity)}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, -1)}
                      className="w-8 h-8 rounded-full bg-white border border-[var(--color-border-hairline)] flex items-center justify-center text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, 1)}
                      className="w-8 h-8 rounded-full bg-[var(--color-action-primary)] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Totals & Discount */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--color-border-hairline)]">
            <div className="flex items-center justify-between text-sm text-[var(--color-text-secondary)]">
              <span>Subtotal</span>
              <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                {formatINR(subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 text-sm">
              <label className="text-[var(--color-text-secondary)]" htmlFor="discount-input">
                Discount (₹)
              </label>
              <input
                id="discount-input"
                type="number"
                min="0"
                max={subtotal}
                disabled={isFreeOrder}
                value={isFreeOrder ? String(subtotal) : discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-28 px-3 py-1.5 rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-right font-semibold text-[var(--color-text-primary)] text-sm tabular-nums disabled:opacity-60"
              />
            </div>

            {/* Free Order Toggle (Family / Friend) */}
            <label className="flex items-center justify-between gap-3 p-3 rounded-[14px] bg-[var(--color-surface-secondary)] cursor-pointer select-none">
              <div>
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Free Order (Family / Friend)
                </div>
                <div className="text-[11px] text-[var(--color-text-secondary)]">
                  Make entire order ₹0 (stock still updates)
                </div>
              </div>
              <div className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  checked={isFreeOrder}
                  onChange={(e) => setIsFreeOrder(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[#d1d5db] rounded-full peer peer-checked:bg-[var(--color-accent-default)] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
              </div>
            </label>

            <div className="flex items-center justify-between p-3.5 rounded-[14px] bg-[var(--color-surface-inverse)] text-white">
              <span className="font-medium text-sm text-[var(--color-text-on-inverse-secondary)]">
                Final Payable
              </span>
              <span className="text-2xl font-semibold tabular-nums text-white">
                {formatINR(total)}
              </span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentMethod("Cash")}
              className={`min-h-[46px] rounded-full border font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                paymentMethod === "Cash"
                  ? "bg-[var(--color-action-primary)] text-white border-[var(--color-action-primary)]"
                  : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)]"
              }`}
            >
              <Banknote className="w-4 h-4" />
              Cash
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod("UPI")}
              className={`min-h-[46px] rounded-full border font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                paymentMethod === "UPI"
                  ? "bg-[var(--color-accent-default)] text-white border-[var(--color-accent-default)]"
                  : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)]"
              }`}
            >
              <Smartphone className="w-4 h-4" />
              UPI
            </button>
          </div>

          {/* Complete Order CTA */}
          <Button
            variant="gold"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={cartLines.length === 0}
            onClick={handleCheckout}
            className="text-base tracking-wide"
          >
            {!submitting && <CheckCircle2 className="w-5 h-5" />}
            {submitting
              ? "COMPLETING..."
              : isFreeOrder
              ? "COMPLETE FREE ORDER • ₹0"
              : `COMPLETE ORDER • ${formatINR(total)}`}
          </Button>
        </div>
      </div>

      <SessionRequiredModal
        open={sessionRequiredOpen}
        onClose={() => setSessionRequiredOpen(false)}
        closedSessions={closedSessions}
        onStartNewSession={() => setOpenCounterOpen(true)}
        onSelectHistoricalSession={(session, reason) =>
          setHistoricalTarget({ session, reason })
        }
      />

      <OpenCounterModal
        open={openCounterOpen}
        onClose={() => setOpenCounterOpen(false)}
        onSuccess={loadData}
      />

      <ReceiptModal
        open={Boolean(completedOrder)}
        onClose={() => setCompletedOrder(null)}
        order={completedOrder}
      />
    </div>
  );
}
