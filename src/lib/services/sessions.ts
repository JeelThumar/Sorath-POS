import crypto from "node:crypto";
import { getDb } from "../db";
import { getKolkataDateString, nowIso } from "../datetime";
import type {
  CashAdjustment,
  CashAdjustmentType,
  CounterSession,
  SessionSummary,
} from "../types";

export class BusinessError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function writeAuditLog(params: {
  entityType: string;
  entityId: string;
  action: string;
  details: Record<string, unknown>;
  counterSessionId?: string | null;
  businessDate?: string | null;
  isLateEntry?: boolean;
  reason?: string | null;
  createdBy?: string | null;
  createdAt?: string;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (
      entity_type, entity_id, action, details_json,
      counter_session_id, business_date, is_late_entry, reason, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.entityType,
    params.entityId,
    params.action,
    JSON.stringify(params.details),
    params.counterSessionId ?? null,
    params.businessDate ?? null,
    params.isLateEntry ? 1 : 0,
    params.reason ?? null,
    params.createdBy ?? "Jeel",
    params.createdAt ?? nowIso()
  );
}

export function getActiveSession(): CounterSession | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM counter_sessions WHERE status = 'open' ORDER BY opened_at DESC LIMIT 1"
    )
    .get() as CounterSession | undefined;
  return row ?? null;
}

export function getLatestSession(): CounterSession | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM counter_sessions ORDER BY opened_at DESC LIMIT 1")
    .get() as CounterSession | undefined;
  return row ?? null;
}

export function getSessionById(id: string): CounterSession | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM counter_sessions WHERE id = ?")
    .get(id) as CounterSession | undefined;
  return row ?? null;
}

export function listSessions(status?: "open" | "closed", limit = 100): CounterSession[] {
  const db = getDb();
  if (status) {
    return db
      .prepare(
        "SELECT * FROM counter_sessions WHERE status = ? ORDER BY opened_at DESC LIMIT ?"
      )
      .all(status, limit) as CounterSession[];
  }
  return db
    .prepare("SELECT * FROM counter_sessions ORDER BY opened_at DESC LIMIT ?")
    .all(limit) as CounterSession[];
}

export function computeSessionSummary(sessionId: string): SessionSummary {
  const db = getDb();
  const session = getSessionById(sessionId);
  if (!session) {
    throw new BusinessError("SESSION_NOT_FOUND", "Counter session not found.", 404);
  }

  const orderAgg = db
    .prepare(
      `SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_orders,
        COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled_orders,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN subtotal ELSE 0 END), 0) as gross_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN discount ELSE 0 END), 0) as total_discounts,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) as net_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'Cash' THEN total ELSE 0 END), 0) as cash_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'UPI' THEN total ELSE 0 END), 0) as upi_sales,
        COALESCE(SUM(CASE WHEN refund_method = 'Cash' THEN refund_amount ELSE 0 END), 0) as cash_refunds,
        COALESCE(SUM(CASE WHEN refund_method = 'UPI' THEN refund_amount ELSE 0 END), 0) as upi_refunds,
        COALESCE(SUM(refund_amount), 0) as total_refunds,
        COALESCE(SUM(CASE WHEN is_late_entry = 1 THEN 1 ELSE 0 END), 0) as late_orders
      FROM orders
      WHERE counter_session_id = ?`
    )
    .get(sessionId) as {
    total_orders: number;
    completed_orders: number;
    cancelled_orders: number;
    gross_sales: number;
    total_discounts: number;
    net_sales: number;
    cash_sales: number;
    upi_sales: number;
    cash_refunds: number;
    upi_refunds: number;
    total_refunds: number;
    late_orders: number;
  };

  const expenseAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN payment_method = 'Cash' THEN amount ELSE 0 END), 0) as cash_expenses,
        COALESCE(SUM(CASE WHEN payment_method = 'UPI' THEN amount ELSE 0 END), 0) as upi_expenses,
        COALESCE(SUM(amount), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN is_late_entry = 1 THEN 1 ELSE 0 END), 0) as late_expenses
      FROM expenses
      WHERE counter_session_id = ?`
    )
    .get(sessionId) as {
    cash_expenses: number;
    upi_expenses: number;
    total_expenses: number;
    late_expenses: number;
  };

  const cashAdjAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN adjustment_type = 'cash_added' THEN amount ELSE 0 END), 0) as cash_added,
        COALESCE(SUM(CASE WHEN adjustment_type = 'cash_withdrawn' THEN amount ELSE 0 END), 0) as cash_withdrawn,
        COALESCE(SUM(CASE WHEN is_late_entry = 1 THEN 1 ELSE 0 END), 0) as late_adjustments
      FROM cash_adjustments
      WHERE counter_session_id = ?`
    )
    .get(sessionId) as {
    cash_added: number;
    cash_withdrawn: number;
    late_adjustments: number;
  };

  const expectedClosingCash =
    Number(session.opening_cash) +
    Number(orderAgg.cash_sales) -
    Number(orderAgg.cash_refunds) -
    Number(expenseAgg.cash_expenses) +
    Number(cashAdjAgg.cash_added) -
    Number(cashAdjAgg.cash_withdrawn);

  let cashDifference: number | null = null;
  let reconciliationStatus: "open" | "matched" | "short" | "excess" = "open";

  if (session.status === "closed" && session.actual_closing_cash !== null) {
    cashDifference = Number(session.actual_closing_cash) - expectedClosingCash;
    if (Math.abs(cashDifference) < 0.01) {
      cashDifference = 0;
      reconciliationStatus = "matched";
    } else if (cashDifference < 0) {
      reconciliationStatus = "short";
    } else {
      reconciliationStatus = "excess";
    }
  }

  let originalClosingReport: Record<string, unknown> | null = null;
  if (session.original_closing_report_json) {
    try {
      originalClosingReport = JSON.parse(session.original_closing_report_json);
    } catch {
      originalClosingReport = null;
    }
  }

  return {
    session,
    total_orders: orderAgg.total_orders,
    completed_orders: orderAgg.completed_orders,
    cancelled_orders: orderAgg.cancelled_orders,
    gross_sales: orderAgg.gross_sales,
    total_discounts: orderAgg.total_discounts,
    net_sales: orderAgg.net_sales,
    cash_sales: orderAgg.cash_sales,
    upi_sales: orderAgg.upi_sales,
    cash_refunds: orderAgg.cash_refunds,
    upi_refunds: orderAgg.upi_refunds,
    total_refunds: orderAgg.total_refunds,
    cash_expenses: expenseAgg.cash_expenses,
    upi_expenses: expenseAgg.upi_expenses,
    total_expenses: expenseAgg.total_expenses,
    cash_added: cashAdjAgg.cash_added,
    cash_withdrawn: cashAdjAgg.cash_withdrawn,
    expected_closing_cash: expectedClosingCash,
    actual_closing_cash: session.actual_closing_cash,
    cash_difference: cashDifference,
    reconciliation_status: reconciliationStatus,
    late_entries_count:
      orderAgg.late_orders + expenseAgg.late_expenses + cashAdjAgg.late_adjustments,
    original_closing_report: originalClosingReport,
  };
}

export function refreshClosedSessionReconciliation(sessionId: string): void {
  const db = getDb();
  const session = getSessionById(sessionId);
  if (!session || session.status !== "closed") return;
  const summary = computeSessionSummary(sessionId);
  db.prepare(
    `UPDATE counter_sessions
     SET expected_closing_cash = ?,
         cash_difference = ?,
         has_late_adjustments = 1
     WHERE id = ?`
  ).run(summary.expected_closing_cash, summary.cash_difference, sessionId);
}

export function openSession(params: {
  openingCash: number;
  businessDate?: string;
  openingNotes?: string;
  createdBy?: string;
  openedAt?: string;
}): CounterSession {
  const db = getDb();
  const active = getActiveSession();
  if (active) {
    throw new BusinessError(
      "SESSION_ALREADY_OPEN",
      `Counter session ${active.id} is already open. Close it before opening a new one.`,
      409
    );
  }

  const openingCash = Number(params.openingCash);
  if (Number.isNaN(openingCash) || openingCash < 0) {
    throw new BusinessError("INVALID_AMOUNT", "Opening cash must be 0 or greater.");
  }

  const openedAt = params.openedAt ?? nowIso();
  const businessDate = params.businessDate || getKolkataDateString(openedAt);
  const dateCompact = businessDate.replace(/-/g, "");

  const existingForDate = db
    .prepare("SELECT COUNT(*) as count FROM counter_sessions WHERE business_date = ?")
    .get(businessDate) as { count: number };
  const seq = String(existingForDate.count + 1).padStart(3, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const sessionId = `SES-${dateCompact}-${seq}-${suffix}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO counter_sessions (
        id, business_date, status, opened_at, opening_cash, opening_notes, created_by, created_at
      ) VALUES (?, ?, 'open', ?, ?, ?, ?, ?)`
    ).run(
      sessionId,
      businessDate,
      openedAt,
      openingCash,
      params.openingNotes?.trim() || null,
      params.createdBy || "Jeel",
      openedAt
    );

    writeAuditLog({
      entityType: "counter_session",
      entityId: sessionId,
      action: "open_counter",
      details: {
        opening_cash: openingCash,
        business_date: businessDate,
        opening_notes: params.openingNotes?.trim() || null,
      },
      counterSessionId: sessionId,
      businessDate,
      createdBy: params.createdBy || "Jeel",
      createdAt: openedAt,
    });
  });

  tx();
  return getSessionById(sessionId)!;
}

export function closeSession(params: {
  sessionId?: string;
  actualClosingCash: number;
  closingNotes?: string;
  closedAt?: string;
}): SessionSummary {
  const db = getDb();
  const target = params.sessionId
    ? getSessionById(params.sessionId)
    : getActiveSession();

  if (!target) {
    throw new BusinessError("NO_OPEN_SESSION", "No active counter session found to close.", 404);
  }
  if (target.status === "closed") {
    throw new BusinessError("SESSION_ALREADY_CLOSED", "This counter session is already closed.", 409);
  }

  const actualClosingCash = Number(params.actualClosingCash);
  if (Number.isNaN(actualClosingCash) || actualClosingCash < 0) {
    throw new BusinessError("INVALID_AMOUNT", "Actual closing cash must be 0 or greater.");
  }

  const closedAt = params.closedAt ?? nowIso();
  const summaryBeforeClose = computeSessionSummary(target.id);
  const expectedClosingCash = summaryBeforeClose.expected_closing_cash;
  const cashDifference = actualClosingCash - expectedClosingCash;

  const originalReportSnapshot = {
    session_id: target.id,
    business_date: target.business_date,
    opened_at: target.opened_at,
    closed_at: closedAt,
    opening_cash: target.opening_cash,
    total_orders: summaryBeforeClose.total_orders,
    completed_orders: summaryBeforeClose.completed_orders,
    cancelled_orders: summaryBeforeClose.cancelled_orders,
    gross_sales: summaryBeforeClose.gross_sales,
    total_discounts: summaryBeforeClose.total_discounts,
    net_sales: summaryBeforeClose.net_sales,
    cash_sales: summaryBeforeClose.cash_sales,
    upi_sales: summaryBeforeClose.upi_sales,
    cash_refunds: summaryBeforeClose.cash_refunds,
    upi_refunds: summaryBeforeClose.upi_refunds,
    cash_expenses: summaryBeforeClose.cash_expenses,
    upi_expenses: summaryBeforeClose.upi_expenses,
    cash_added: summaryBeforeClose.cash_added,
    cash_withdrawn: summaryBeforeClose.cash_withdrawn,
    expected_closing_cash: expectedClosingCash,
    actual_closing_cash: actualClosingCash,
    cash_difference: cashDifference,
  };

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE counter_sessions
       SET status = 'closed',
           closed_at = ?,
           actual_closing_cash = ?,
           expected_closing_cash = ?,
           cash_difference = ?,
           closing_notes = ?,
           original_closing_report_json = ?
       WHERE id = ?`
    ).run(
      closedAt,
      actualClosingCash,
      expectedClosingCash,
      cashDifference,
      params.closingNotes?.trim() || null,
      JSON.stringify(originalReportSnapshot),
      target.id
    );

    writeAuditLog({
      entityType: "counter_session",
      entityId: target.id,
      action: "close_counter",
      details: originalReportSnapshot,
      counterSessionId: target.id,
      businessDate: target.business_date,
      createdAt: closedAt,
    });
  });

  tx();
  return computeSessionSummary(target.id);
}

export function resolveTargetSession(params: {
  historicalSessionId?: string;
  lateEntryReason?: string;
}): { session: CounterSession; isLateEntry: boolean; lateEntryReason: string | null } {
  if (params.historicalSessionId) {
    const hist = getSessionById(params.historicalSessionId);
    if (!hist) {
      throw new BusinessError("SESSION_NOT_FOUND", "Selected historical session does not exist.", 404);
    }
    if (hist.status !== "closed") {
      throw new BusinessError(
        "INVALID_HISTORICAL_SESSION",
        "Historical entry can only target a closed counter session."
      );
    }
    const reason = params.lateEntryReason?.trim();
    if (!reason) {
      throw new BusinessError(
        "LATE_REASON_REQUIRED",
        "A reason is required when adding a late entry to a previous closed session."
      );
    }
    return { session: hist, isLateEntry: true, lateEntryReason: reason };
  }

  const active = getActiveSession();
  if (!active) {
    throw new BusinessError(
      "NO_OPEN_SESSION",
      "Counter is currently closed. Please start a new counter session or explicitly select a previous closed session.",
      409
    );
  }
  return { session: active, isLateEntry: false, lateEntryReason: null };
}

export function addCashAdjustment(params: {
  adjustmentType: CashAdjustmentType;
  amount: number;
  reason: string;
  historicalSessionId?: string;
  lateEntryReason?: string;
  createdBy?: string;
  createdAt?: string;
}): CashAdjustment {
  const db = getDb();
  const amount = Number(params.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    throw new BusinessError("INVALID_AMOUNT", "Cash adjustment amount must be greater than 0.");
  }
  const reason = params.reason?.trim();
  if (!reason) {
    throw new BusinessError("REASON_REQUIRED", "A reason is required for cash adjustments.");
  }

  const { session, isLateEntry, lateEntryReason } = resolveTargetSession({
    historicalSessionId: params.historicalSessionId,
    lateEntryReason: params.lateEntryReason || reason,
  });

  const createdAt = params.createdAt ?? nowIso();
  const id = `ADJ-${session.business_date.replace(/-/g, "")}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO cash_adjustments (
        id, counter_session_id, business_date, adjustment_type,
        amount, reason, is_late_entry, late_entry_reason, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      session.id,
      session.business_date,
      params.adjustmentType,
      amount,
      reason,
      isLateEntry ? 1 : 0,
      lateEntryReason,
      params.createdBy || "Jeel",
      createdAt
    );

    if (isLateEntry) {
      refreshClosedSessionReconciliation(session.id);
    }

    writeAuditLog({
      entityType: "cash_adjustment",
      entityId: id,
      action: isLateEntry ? "late_cash_adjustment" : "cash_adjustment",
      details: {
        adjustment_type: params.adjustmentType,
        amount,
        reason,
      },
      counterSessionId: session.id,
      businessDate: session.business_date,
      isLateEntry,
      reason: lateEntryReason ?? reason,
      createdBy: params.createdBy || "Jeel",
      createdAt,
    });
  });

  tx();
  return db.prepare("SELECT * FROM cash_adjustments WHERE id = ?").get(id) as CashAdjustment;
}

export function listCashAdjustments(sessionId?: string): CashAdjustment[] {
  const db = getDb();
  if (sessionId) {
    return db
      .prepare(
        "SELECT * FROM cash_adjustments WHERE counter_session_id = ? ORDER BY created_at DESC"
      )
      .all(sessionId) as CashAdjustment[];
  }
  return db
    .prepare("SELECT * FROM cash_adjustments ORDER BY created_at DESC LIMIT 100")
    .all() as CashAdjustment[];
}
