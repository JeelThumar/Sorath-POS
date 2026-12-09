import crypto from "node:crypto";
import { getDb } from "../db";
import { nowIso } from "../datetime";
import type { Expense, PaymentMethod } from "../types";
import {
  BusinessError,
  refreshClosedSessionReconciliation,
  resolveTargetSession,
  writeAuditLog,
} from "./sessions";

export function listExpenses(filters?: {
  category?: string;
  paymentMethod?: PaymentMethod | "";
  businessDate?: string;
  sessionId?: string;
  createdBy?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Expense[] {
  const db = getDb();
  const conditions: string[] = [];
  const args: unknown[] = [];

  if (filters?.category) {
    conditions.push("category = ?");
    args.push(filters.category);
  }
  if (filters?.paymentMethod) {
    conditions.push("payment_method = ?");
    args.push(filters.paymentMethod);
  }
  if (filters?.businessDate) {
    conditions.push("business_date = ?");
    args.push(filters.businessDate);
  }
  if (filters?.sessionId) {
    conditions.push("counter_session_id = ?");
    args.push(filters.sessionId);
  }
  if (filters?.createdBy) {
    conditions.push("created_by = ?");
    args.push(filters.createdBy);
  }
  if (filters?.startDate && filters?.endDate) {
    conditions.push("business_date BETWEEN ? AND ?");
    args.push(filters.startDate, filters.endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = filters?.limit ?? 200;

  return db
    .prepare(`SELECT * FROM expenses ${whereClause} ORDER BY created_at DESC LIMIT ?`)
    .all(...args, limit) as Expense[];
}

export function createExpense(params: {
  title: string;
  amount: number;
  category: string;
  paymentMethod: PaymentMethod;
  description?: string;
  receiptAttachment?: string;
  historicalSessionId?: string;
  lateEntryReason?: string;
  createdBy?: string;
  createdAt?: string;
}): Expense {
  const db = getDb();
  const title = params.title?.trim();
  if (!title) {
    throw new BusinessError("INVALID_TITLE", "Expense title is required.");
  }
  const amount = Number(params.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    throw new BusinessError("INVALID_AMOUNT", "Expense amount must be greater than 0.");
  }
  if (params.paymentMethod !== "Cash" && params.paymentMethod !== "UPI") {
    throw new BusinessError("INVALID_PAYMENT", "Payment method must be Cash or UPI.");
  }

  const { session, isLateEntry, lateEntryReason } = resolveTargetSession({
    historicalSessionId: params.historicalSessionId,
    lateEntryReason: params.lateEntryReason,
  });

  const createdAt = params.createdAt ?? nowIso();
  const dateCompact = session.business_date.replace(/-/g, "");
  const id = `EXP-${dateCompact}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO expenses (
        id, title, amount, category, payment_method, description,
        receipt_attachment, counter_session_id, business_date, created_at,
        is_late_entry, late_entry_reason, created_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title,
      amount,
      params.category || "Other",
      params.paymentMethod,
      params.description?.trim() || null,
      params.receiptAttachment || null,
      session.id,
      session.business_date,
      createdAt,
      isLateEntry ? 1 : 0,
      lateEntryReason,
      params.createdBy || "Jeel",
      createdAt
    );

    if (isLateEntry) {
      refreshClosedSessionReconciliation(session.id);
    }

    writeAuditLog({
      entityType: "expense",
      entityId: id,
      action: isLateEntry ? "late_expense_created" : "expense_created",
      details: {
        title,
        amount,
        category: params.category || "Other",
        payment_method: params.paymentMethod,
      },
      counterSessionId: session.id,
      businessDate: session.business_date,
      isLateEntry,
      reason: lateEntryReason,
      createdAt,
    });
  });

  tx();
  return db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as Expense;
}

export function updateExpense(
  id: string,
  patch: {
    title?: string;
    amount?: number;
    category?: string;
    paymentMethod?: PaymentMethod;
    description?: string;
  }
): Expense {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as
    | Expense
    | undefined;
  if (!existing) {
    throw new BusinessError("EXPENSE_NOT_FOUND", "Expense not found.", 404);
  }

  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  const amount = patch.amount !== undefined ? Number(patch.amount) : existing.amount;
  const category = patch.category ?? existing.category;
  const paymentMethod = patch.paymentMethod ?? existing.payment_method;
  const description =
    patch.description !== undefined ? patch.description.trim() || null : existing.description;

  if (!title) throw new BusinessError("INVALID_TITLE", "Expense title is required.");
  if (Number.isNaN(amount) || amount <= 0) {
    throw new BusinessError("INVALID_AMOUNT", "Expense amount must be greater than 0.");
  }

  const now = nowIso();
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE expenses
       SET title = ?, amount = ?, category = ?, payment_method = ?, description = ?, updated_at = ?
       WHERE id = ?`
    ).run(title, amount, category, paymentMethod, description, now, id);

    refreshClosedSessionReconciliation(existing.counter_session_id);

    writeAuditLog({
      entityType: "expense",
      entityId: id,
      action: "expense_updated",
      details: { title, amount, category, payment_method: paymentMethod },
      counterSessionId: existing.counter_session_id,
      businessDate: existing.business_date,
      createdAt: now,
    });
  });

  tx();
  return db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as Expense;
}

export function deleteExpense(
  id: string,
  reason = "Deleted by owner"
): { deletedId: string } {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as
    | Expense
    | undefined;
  if (!existing) {
    throw new BusinessError("EXPENSE_NOT_FOUND", "Expense not found.", 404);
  }

  const now = nowIso();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
    refreshClosedSessionReconciliation(existing.counter_session_id);
    writeAuditLog({
      entityType: "expense",
      entityId: id,
      action: "expense_deleted",
      details: {
        title: existing.title,
        amount: existing.amount,
        category: existing.category,
        payment_method: existing.payment_method,
      },
      counterSessionId: existing.counter_session_id,
      businessDate: existing.business_date,
      reason,
      createdAt: now,
    });
  });

  tx();
  return { deletedId: id };
}
