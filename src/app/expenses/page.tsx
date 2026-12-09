"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Banknote, Smartphone, FileSpreadsheet } from "lucide-react";
import { exportExpensesToExcel } from "@/lib/excel-export";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { PageLoader } from "@/components/ui/LoadingState";
import { useToast } from "@/components/ui/Toast";
import {
  OpenCounterModal,
  SessionRequiredModal,
} from "@/components/CounterModal";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatINR,
} from "@/lib/datetime";
import {
  EXPENSE_CATEGORIES,
  type CounterSession,
  type Expense,
  type PaymentMethod,
} from "@/lib/types";

export default function ExpensesPage() {
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeSession, setActiveSession] = useState<CounterSession | null>(null);
  const [closedSessions, setClosedSessions] = useState<CounterSession[]>([]);
  const [filterCat, setFilterCat] = useState("");
  const [filterMethod, setFilterMethod] = useState<"" | PaymentMethod>("");
  const [filterDate, setFilterDate] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [description, setDescription] = useState("");
  const [historicalTarget, setHistoricalTarget] = useState<{
    session: CounterSession;
    reason: string;
  } | null>(null);

  const [sessionRequiredOpen, setSessionRequiredOpen] = useState(false);
  const [openCounterOpen, setOpenCounterOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (filterCat) sp.set("category", filterCat);
      if (filterMethod) sp.set("paymentMethod", filterMethod);
      if (filterDate) sp.set("businessDate", filterDate);

      const [expRes, sesRes] = await Promise.all([
        fetch(`/api/expenses?${sp.toString()}`),
        fetch("/api/sessions"),
      ]);
      const expJson = await expRes.json();
      const sesJson = await sesRes.json();
      setExpenses(expJson.expenses ?? []);
      setActiveSession(sesJson.activeSession ?? null);
      setClosedSessions(
        (sesJson.sessions ?? []).filter((s: CounterSession) => s.status === "closed")
      );
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterMethod, filterDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAdd() {
    setEditing(null);
    setTitle("");
    setAmount("");
    setCategory(EXPENSE_CATEGORIES[0]);
    setPaymentMethod("Cash");
    setDescription("");
    setHistoricalTarget(null);
    setFormOpen(true);
  }

  function openEdit(exp: Expense) {
    setEditing(exp);
    setTitle(exp.title);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setPaymentMethod(exp.payment_method);
    setDescription(exp.description || "");
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing && !activeSession && !historicalTarget) {
      setSessionRequiredOpen(true);
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/expenses/${editing.id}` : "/api/expenses";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          amount: Number(amount),
          category,
          paymentMethod,
          description,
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
        throw new Error(data.error || "Failed to save expense");
      }
      showToast(editing ? "Expense updated" : "Expense recorded", "success");
      setFormOpen(false);
      setHistoricalTarget(null);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExpense() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/expenses/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Deleted from expenses" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete expense");
      showToast(`Expense "${deleteTarget.title}" deleted`, "success");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error deleting expense", "error");
    } finally {
      setDeleting(false);
    }
  }

  const totalCash = expenses
    .filter((e) => e.payment_method === "Cash")
    .reduce((s, e) => s + e.amount, 0);
  const totalUpi = expenses
    .filter((e) => e.payment_method === "UPI")
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
            Expenses
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Cash & UPI expenses tracked separately
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            disabled={expenses.length === 0}
            onClick={() => {
              exportExpensesToExcel(expenses);
              showToast(`Exported ${expenses.length} expenses to Excel`, "success");
            }}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </Button>
          <Button variant="gold" size="md" onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="card-minimal p-3.5">
          <div className="text-[11px] text-[var(--color-text-secondary)] font-medium">
            Total
          </div>
          <div className="text-base font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
            {formatINR(totalCash + totalUpi)}
          </div>
        </div>
        <div className="card-minimal p-3.5">
          <div className="text-[11px] text-[var(--color-text-secondary)] font-medium">
            Cash
          </div>
          <div className="text-base font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
            {formatINR(totalCash)}
          </div>
        </div>
        <div className="card-minimal p-3.5">
          <div className="text-[11px] text-[var(--color-accent-default)] font-medium">
            UPI
          </div>
          <div className="text-base font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
            {formatINR(totalUpi)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card-minimal p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <Select
          value={filterCat}
          onChange={setFilterCat}
          options={[
            { value: "", label: "All Categories" },
            ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
          ]}
        />
        <Select
          value={filterMethod}
          onChange={(v) => setFilterMethod(v as "" | PaymentMethod)}
          options={[
            { value: "", label: "All Payment Methods" },
            { value: "Cash", label: "Cash Only" },
            { value: "UPI", label: "UPI Only" },
          ]}
        />
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="w-full min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-[13px] font-medium focus:outline-none focus:border-[var(--color-accent-default)]"
        />
      </div>

      {/* Expense List */}
      {loading && expenses.length === 0 ? (
        <PageLoader label="Loading expenses..." />
      ) : expenses.length === 0 ? (
        <div className="py-12 text-center card-minimal text-sm text-[var(--color-text-secondary)]">
          No expenses recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="card-minimal p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[var(--color-text-primary)]">
                    {exp.title}
                  </span>
                  <Badge variant="default">{exp.category}</Badge>
                  <Badge variant={exp.payment_method === "Cash" ? "brown" : "gold"}>
                    {exp.payment_method === "Cash" ? (
                      <Banknote className="w-3 h-3" />
                    ) : (
                      <Smartphone className="w-3 h-3" />
                    )}
                    {exp.payment_method}
                  </Badge>
                  {exp.is_late_entry === 1 && (
                    <Badge variant="warning">Late Entry</Badge>
                  )}
                  {exp.created_by && (
                    <Badge variant="default">By {exp.created_by}</Badge>
                  )}
                </div>
                {exp.description && (
                  <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                    {exp.description}
                  </p>
                )}
                <div className="text-[11px] text-[var(--color-text-secondary)] mt-1">
                  Business Date: {formatBusinessDate(exp.business_date)} •{" "}
                  {formatDateTimeIST(exp.created_at)}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right">
                  <div className="text-base font-semibold text-[var(--color-status-expense)] tabular-nums">
                    -{formatINR(exp.amount)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(exp)}
                  className="w-9 h-9 rounded-full bg-[var(--color-surface-secondary)] flex items-center justify-center text-[var(--color-text-primary)] cursor-pointer hover:bg-[#e5e7eb]"
                  aria-label="Edit expense"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(exp)}
                  className="w-9 h-9 rounded-full bg-[#fdecec] flex items-center justify-center text-[var(--color-status-expense)] cursor-pointer hover:bg-[#fbd5d5]"
                  aria-label="Delete expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Expense" : "Add Business Expense"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {historicalTarget && !editing && (
            <div className="p-3 rounded-[12px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8] text-xs font-medium text-[var(--color-status-warning-text)]">
              Late Entry – Added to Previous Closed Session (
              {historicalTarget.session.id})
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Expense Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Fresh Buffalo Milk 20L"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-base font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Category
              </label>
              <Select
                value={category}
                onChange={setCategory}
                options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Payment Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["Cash", "UPI"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2.5 rounded-full border text-sm font-semibold cursor-pointer ${
                    paymentMethod === m
                      ? m === "Cash"
                        ? "bg-[var(--color-action-primary)] text-white border-[var(--color-action-primary)]"
                        : "bg-[var(--color-accent-default)] text-white border-[var(--color-accent-default)]"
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
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              fullWidth
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving} fullWidth>
              {saving ? "Saving..." : editing ? "Save Changes" : "Save Expense"}
            </Button>
          </div>
        </form>
      </Modal>

      <SessionRequiredModal
        open={sessionRequiredOpen}
        onClose={() => setSessionRequiredOpen(false)}
        closedSessions={closedSessions}
        onStartNewSession={() => setOpenCounterOpen(true)}
        onSelectHistoricalSession={(session, reason) => {
          setHistoricalTarget({ session, reason });
          setFormOpen(true);
        }}
      />

      <OpenCounterModal
        open={openCounterOpen}
        onClose={() => setOpenCounterOpen(false)}
        onSuccess={loadData}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Expense"
        subtitle={
          deleteTarget
            ? `${deleteTarget.title} • ${formatINR(deleteTarget.amount)}`
            : ""
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Are you sure you want to permanently delete{" "}
            <span className="font-semibold text-[var(--color-text-primary)]">
              {deleteTarget?.title}
            </span>{" "}
            ({deleteTarget ? formatINR(deleteTarget.amount) : ""})? This will
            update cash reconciliation and reports.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              fullWidth
            >
              Keep Expense
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              onClick={handleDeleteExpense}
              fullWidth
            >
              {!deleting && <Trash2 className="w-4 h-4" />}
              {deleting ? "Deleting..." : "Delete Expense"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
