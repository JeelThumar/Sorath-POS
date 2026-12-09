import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resetDbCacheForTests, getDb } from "../src/lib/db";
import {
  openSession,
  closeSession,
  computeSessionSummary,
  getSessionById,
  addCashAdjustment,
} from "../src/lib/services/sessions";
import {
  createOrder,
  cancelOrder,
  listOrders,
} from "../src/lib/services/orders";
import { createExpense } from "../src/lib/services/expenses";
import {
  listProducts,
  updateProduct,
  adjustInventory,
} from "../src/lib/services/inventory";
import { getDashboardData } from "../src/lib/services/analytics";
import {
  exportFullBackup,
  restoreFullBackup,
  listAuditLogs,
} from "../src/lib/services/settings";

let testDbFile: string;

beforeEach(() => {
  resetDbCacheForTests();
  testDbFile = path.join(
    os.tmpdir(),
    `sorath-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  );
  process.env.SORATH_DB_PATH = testDbFile;
  getDb();
});

describe("SORATH POS — Mandatory Business Logic Tests", () => {
  it("Test 1: Midnight-crossing session keeps all 40 orders on Business Date Dec 9", () => {
    const s1 = openSession({
      openingCash: 1000,
      businessDate: "2026-12-09",
      openedAt: "2026-12-09T14:30:00.000Z", // 8:00 PM IST
    });

    const products = listProducts();
    const khajurDoodh = products.find((p) => p.name === "Khajur Doodh")!;

    // Ensure enough stock for 40 orders
    adjustInventory({
      productId: khajurDoodh.id,
      movementType: "stock_added",
      quantityChange: 50,
      reason: "Evening batch",
    });

    // 30 orders before midnight IST
    for (let i = 0; i < 30; i++) {
      createOrder({
        items: [{ productId: khajurDoodh.id, quantity: 1 }],
        paymentMethod: "Cash",
        createdAt: "2026-12-09T17:00:00.000Z", // 10:30 PM IST Dec 9
      });
    }

    // 10 orders after midnight IST (Dec 10 12:30 AM & 2:00 AM IST)
    for (let i = 0; i < 10; i++) {
      createOrder({
        items: [{ productId: khajurDoodh.id, quantity: 1 }],
        paymentMethod: "UPI",
        createdAt: "2026-12-09T19:00:00.000Z", // 12:30 AM IST Dec 10
      });
    }

    const summary = closeSession({
      sessionId: s1.id,
      actualClosingCash: 2500,
      closedAt: "2026-12-09T19:30:00.000Z", // 1:00 AM IST Dec 10
    });

    expect(summary.completed_orders).toBe(40);
    const dec9Orders = listOrders({ businessDate: "2026-12-09" });
    expect(dec9Orders.length).toBe(40);

    const dash = getDashboardData({ range: "today" });
    expect(dash.activeBusinessDate).toBe("2026-12-09");
    expect(dash.metrics.total_orders).toBe(40);
  });

  it("Test 2: New Session on Dec 10 is completely separate from Dec 9", () => {
    const s1 = openSession({
      openingCash: 1000,
      businessDate: "2026-12-09",
      openedAt: "2026-12-09T14:30:00.000Z",
    });
    const products = listProducts();
    const khajur = products[0];

    createOrder({
      items: [{ productId: khajur.id, quantity: 1 }],
      paymentMethod: "Cash",
    });
    closeSession({ sessionId: s1.id, actualClosingCash: 1050 });

    const s2 = openSession({
      openingCash: 1200,
      businessDate: "2026-12-10",
      openedAt: "2026-12-10T14:30:00.000Z",
    });
    for (let i = 0; i < 15; i++) {
      createOrder({
        items: [{ productId: khajur.id, quantity: 1 }],
        paymentMethod: "Cash",
      });
    }

    const dec10Orders = listOrders({ businessDate: "2026-12-10" });
    expect(dec10Orders.length).toBe(15);
    expect(dec10Orders.every((o) => o.counter_session_id === s2.id)).toBe(true);
    expect(listOrders({ businessDate: "2026-12-09" }).length).toBe(1);
  });

  it("Test 3: Late Entry defaults to requiring a new session, and explicit historical entry preserves closed session timestamps & original report", () => {
    const s1 = openSession({
      openingCash: 1000,
      businessDate: "2026-12-09",
      openedAt: "2026-12-09T14:30:00.000Z",
    });
    const products = listProducts();
    const khajur = products.find((p) => p.name === "Khajur Doodh")!;

    createOrder({
      items: [{ productId: khajur.id, quantity: 2 }],
      paymentMethod: "Cash",
    });
    const closedSummary = closeSession({
      sessionId: s1.id,
      actualClosingCash: 1100,
      closedAt: "2026-12-09T19:30:00.000Z",
    });

    // Attempting new order after closing without historicalSessionId must fail with NO_OPEN_SESSION
    expect(() =>
      createOrder({
        items: [{ productId: khajur.id, quantity: 1 }],
        paymentMethod: "Cash",
      })
    ).toThrow(/Counter is currently closed/);

    // Explicit historical entry
    const lateOrder = createOrder({
      items: [{ productId: khajur.id, quantity: 1 }],
      paymentMethod: "Cash",
      historicalSessionId: s1.id,
      lateEntryReason: "Missed late-night parcel order",
    });

    expect(lateOrder.is_late_entry).toBe(1);
    expect(lateOrder.counter_session_id).toBe(s1.id);
    expect(lateOrder.business_date).toBe("2026-12-09");

    // Late expense
    const lateExp = createExpense({
      title: "Ice block",
      amount: 50,
      category: "Other",
      paymentMethod: "Cash",
      historicalSessionId: s1.id,
      lateEntryReason: "Forgot to log ice expense",
    });
    expect(lateExp.is_late_entry).toBe(1);

    const sessionAfter = getSessionById(s1.id)!;
    expect(sessionAfter.status).toBe("closed");
    expect(sessionAfter.opened_at).toBe("2026-12-09T14:30:00.000Z");
    expect(sessionAfter.closed_at).toBe("2026-12-09T19:30:00.000Z");
    expect(sessionAfter.has_late_adjustments).toBe(1);

    const updatedSummary = computeSessionSummary(s1.id);
    expect(updatedSummary.completed_orders).toBe(2);
    expect(updatedSummary.late_entries_count).toBe(2);
    // Original snapshot preserved!
    expect(closedSummary.original_closing_report?.completed_orders).toBe(1);
    expect(updatedSummary.original_closing_report?.completed_orders).toBe(1);

    const logs = listAuditLogs(20);
    expect(logs.some((l) => l.is_late_entry === 1 && l.entity_id === lateOrder.id)).toBe(
      true
    );
  });

  it("Test 4: Cash Reconciliation excludes UPI and computes Expected Closing Cash = 2800", () => {
    const s1 = openSession({
      openingCash: 1000,
      businessDate: "2026-12-09",
    });
    const products = listProducts();
    const khajur = products.find((p) => p.name === "Khajur Doodh")!; // ₹50
    adjustInventory({
      productId: khajur.id,
      movementType: "stock_added",
      quantityChange: 100,
      reason: "Stock up",
    });

    // Cash sales: ₹2,000 (40 × ₹50)
    createOrder({
      items: [{ productId: khajur.id, quantity: 40 }],
      paymentMethod: "Cash",
    });
    // UPI sales: ₹1,500 (30 × ₹50)
    createOrder({
      items: [{ productId: khajur.id, quantity: 30 }],
      paymentMethod: "UPI",
    });
    // Cash expense: ₹200
    createExpense({
      title: "Milk purchase",
      amount: 200,
      category: "Milk Purchase",
      paymentMethod: "Cash",
    });

    const summary = closeSession({
      sessionId: s1.id,
      actualClosingCash: 2800,
    });

    expect(summary.cash_sales).toBe(2000);
    expect(summary.upi_sales).toBe(1500);
    expect(summary.cash_expenses).toBe(200);
    expect(summary.expected_closing_cash).toBe(2800);
    expect(summary.cash_difference).toBe(0);
    expect(summary.reconciliation_status).toBe("matched");

    // Also test cash adjustment
    addCashAdjustment({
      adjustmentType: "cash_added",
      amount: 500,
      reason: "Late change added",
      historicalSessionId: s1.id,
      lateEntryReason: "Change added",
    });
    expect(computeSessionSummary(s1.id).expected_closing_cash).toBe(3300);
  });

  it("Test 5: Inventory opening 50, sell 5 -> 45, cancel order of 2 -> 47", () => {
    openSession({ openingCash: 500, businessDate: "2026-12-09" });
    const khajur = listProducts().find((p) => p.name === "Khajur Doodh")!;
    expect(khajur.current_stock).toBe(50);

    // Sell 3
    createOrder({
      items: [{ productId: khajur.id, quantity: 3 }],
      paymentMethod: "Cash",
    });
    // Sell 2
    const orderOf2 = createOrder({
      items: [{ productId: khajur.id, quantity: 2 }],
      paymentMethod: "Cash",
    });

    const afterSell5 = listProducts().find((p) => p.id === khajur.id)!;
    expect(afterSell5.current_stock).toBe(45);

    // Cancel order of 2
    const cancelled = cancelOrder(orderOf2.id, "Customer changed mind");
    expect(cancelled.status).toBe("cancelled");

    const afterCancel2 = listProducts().find((p) => p.id === khajur.id)!;
    expect(afterCancel2.current_stock).toBe(47);
  });

  it("Duplicate checkout prevention, historical price preservation, and backup/restore", () => {
    openSession({ openingCash: 500, businessDate: "2026-12-09" });
    const khajur = listProducts().find((p) => p.name === "Khajur Doodh")!;

    const o1 = createOrder({
      items: [{ productId: khajur.id, quantity: 2 }],
      paymentMethod: "Cash",
      clientRequestId: "unique-req-123",
    });
    const o2 = createOrder({
      items: [{ productId: khajur.id, quantity: 2 }],
      paymentMethod: "Cash",
      clientRequestId: "unique-req-123",
    });
    expect(o1.id).toBe(o2.id);

    // Change product price to ₹65 and verify historical order retains ₹50
    updateProduct(khajur.id, { sellingPrice: 65 });
    const orders = listOrders({ businessDate: "2026-12-09" });
    expect(orders[0].items?.[0].unit_price).toBe(50);
    expect(orders[0].total).toBe(100);

    // Backup & Restore
    const backup = exportFullBackup();
    restoreFullBackup(backup);
    expect(listOrders({ businessDate: "2026-12-09" }).length).toBe(1);

    if (fs.existsSync(testDbFile)) {
      fs.unlinkSync(testDbFile);
    }
  });
});
