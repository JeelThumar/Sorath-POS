import crypto from "node:crypto";
import { getDb } from "../db";
import { nowIso } from "../datetime";
import type { Order, OrderItem, PaymentMethod, Product } from "../types";
import {
  BusinessError,
  refreshClosedSessionReconciliation,
  resolveTargetSession,
  writeAuditLog,
} from "./sessions";

export interface CartItemInput {
  productId: number;
  quantity: number;
}

export function getOrderById(orderId: string): Order | null {
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
    | Order
    | undefined;
  if (!order) return null;
  const items = db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC")
    .all(orderId) as OrderItem[];
  return { ...order, items };
}

export function listOrders(filters?: {
  businessDate?: string;
  calendarDate?: string;
  sessionId?: string;
  paymentMethod?: PaymentMethod | "";
  status?: "completed" | "cancelled" | "";
  createdBy?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Order[] {
  const db = getDb();
  const conditions: string[] = [];
  const args: unknown[] = [];

  if (filters?.businessDate) {
    conditions.push("o.business_date = ?");
    args.push(filters.businessDate);
  }
  if (filters?.calendarDate) {
    conditions.push("substr(o.created_at, 1, 10) = ?");
    args.push(filters.calendarDate);
  }
  if (filters?.sessionId) {
    conditions.push("o.counter_session_id = ?");
    args.push(filters.sessionId);
  }
  if (filters?.paymentMethod) {
    conditions.push("o.payment_method = ?");
    args.push(filters.paymentMethod);
  }
  if (filters?.status) {
    conditions.push("o.status = ?");
    args.push(filters.status);
  }
  if (filters?.createdBy) {
    conditions.push("o.created_by = ?");
    args.push(filters.createdBy);
  }
  if (filters?.startDate && filters?.endDate) {
    conditions.push("o.business_date BETWEEN ? AND ?");
    args.push(filters.startDate, filters.endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = filters?.limit ?? 200;

  const orders = db
    .prepare(
      `SELECT o.* FROM orders o ${whereClause} ORDER BY o.created_at DESC LIMIT ?`
    )
    .all(...args, limit) as Order[];

  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const placeholders = orderIds.map(() => "?").join(",");
  const allItems = db
    .prepare(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`
    )
    .all(...orderIds) as OrderItem[];

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of allItems) {
    const arr = itemsByOrder.get(item.order_id) ?? [];
    arr.push(item);
    itemsByOrder.set(item.order_id, arr);
  }

  return orders.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) ?? [],
  }));
}

export function createOrder(params: {
  items: CartItemInput[];
  discount?: number;
  isFreeOrder?: boolean;
  paymentMethod: PaymentMethod;
  clientRequestId?: string;
  notes?: string;
  historicalSessionId?: string;
  lateEntryReason?: string;
  createdBy?: string;
  createdAt?: string;
}): Order {
  const db = getDb();

  // Prevent duplicate checkout submissions via clientRequestId
  if (params.clientRequestId) {
    const existing = db
      .prepare("SELECT id FROM orders WHERE client_request_id = ?")
      .get(params.clientRequestId) as { id: string } | undefined;
    if (existing) {
      return getOrderById(existing.id)!;
    }
  }

  if (!params.items || params.items.length === 0) {
    throw new BusinessError("EMPTY_CART", "Please add at least one product to the order.");
  }

  const discount = Math.max(0, Number(params.discount ?? 0));
  if (Number.isNaN(discount)) {
    throw new BusinessError("INVALID_DISCOUNT", "Discount must be a valid number.");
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
  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM orders WHERE business_date = ?")
    .get(session.business_date) as { count: number };
  const seq = String(countRow.count + 1).padStart(4, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const orderId = `ORD-${dateCompact}-${seq}-${suffix}`;

  const tx = db.transaction(() => {
    let subtotal = 0;
    const resolvedItems: Array<{
      product: Product;
      quantity: number;
      lineTotal: number;
    }> = [];

    for (const item of params.items) {
      const qty = Math.floor(Number(item.quantity));
      if (!qty || qty <= 0) {
        throw new BusinessError("INVALID_QTY", "Item quantity must be at least 1.");
      }

      const product = db
        .prepare("SELECT * FROM products WHERE id = ?")
        .get(item.productId) as Product | undefined;

      if (!product || product.is_archived === 1) {
        throw new BusinessError("PRODUCT_NOT_FOUND", "One of the selected products no longer exists.");
      }
      if (product.is_active === 0) {
        throw new BusinessError(
          "PRODUCT_INACTIVE",
          `${product.name} is currently disabled.`
        );
      }
      if (product.current_stock < qty) {
        throw new BusinessError(
          "INSUFFICIENT_STOCK",
          `Insufficient stock for ${product.name}. Available: ${product.current_stock}, requested: ${qty}.`
        );
      }

      const lineTotal = Number(product.selling_price) * qty;
      subtotal += lineTotal;
      resolvedItems.push({ product, quantity: qty, lineTotal });
    }

    const effectiveDiscount = params.isFreeOrder ? subtotal : discount;
    if (effectiveDiscount > subtotal) {
      throw new BusinessError(
        "INVALID_DISCOUNT",
        "Discount cannot exceed the order subtotal."
      );
    }

    const total = Math.max(0, subtotal - effectiveDiscount);
    const baseNote = params.notes?.trim() || "";
    const finalNotes = params.isFreeOrder
      ? baseNote
        ? `Free Order (Family / Friend) • ${baseNote}`
        : "Free Order (Family / Friend)"
      : baseNote || null;

    db.prepare(
      `INSERT INTO orders (
        id, client_request_id, counter_session_id, business_date, created_at,
        subtotal, discount, total, payment_method, status,
        is_late_entry, late_entry_reason, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?)`
    ).run(
      orderId,
      params.clientRequestId || null,
      session.id,
      session.business_date,
      createdAt,
      subtotal,
      effectiveDiscount,
      total,
      params.paymentMethod,
      isLateEntry ? 1 : 0,
      lateEntryReason,
      finalNotes,
      params.createdBy || "Jeel"
    );

    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, product_name, unit_price, quantity, line_total
      ) VALUES (?, ?, ?, ?, ?, ?)`
    );

    const updateStock = db.prepare(
      "UPDATE products SET current_stock = ?, updated_at = ? WHERE id = ?"
    );

    const insertMov = db.prepare(
      `INSERT INTO inventory_movements (
        product_id, product_name, movement_type, quantity_change,
        stock_before, stock_after, reference_id, counter_session_id,
        business_date, reason, is_late_entry, created_at
      ) VALUES (?, ?, 'sale', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const ri of resolvedItems) {
      insertItem.run(
        orderId,
        ri.product.id,
        ri.product.name,
        ri.product.selling_price,
        ri.quantity,
        ri.lineTotal
      );

      const stockBefore = ri.product.current_stock;
      const stockAfter = stockBefore - ri.quantity;
      updateStock.run(stockAfter, createdAt, ri.product.id);

      insertMov.run(
        ri.product.id,
        ri.product.name,
        -ri.quantity,
        stockBefore,
        stockAfter,
        orderId,
        session.id,
        session.business_date,
        isLateEntry
          ? `Late Entry Sale (${lateEntryReason})`
          : `Order ${orderId}`,
        isLateEntry ? 1 : 0,
        createdAt
      );
    }

    if (isLateEntry) {
      refreshClosedSessionReconciliation(session.id);
    }

    writeAuditLog({
      entityType: "order",
      entityId: orderId,
      action: isLateEntry ? "late_order_created" : "order_created",
      details: {
        subtotal,
        discount,
        total,
        payment_method: params.paymentMethod,
        item_count: resolvedItems.length,
      },
      counterSessionId: session.id,
      businessDate: session.business_date,
      isLateEntry,
      reason: lateEntryReason,
      createdAt,
    });
  });

  tx();
  return getOrderById(orderId)!;
}
export function cancelOrder(orderId: string, reason = "Cancelled by owner"): Order {
  const db = getDb();
  const order = getOrderById(orderId);
  if (!order) {
    throw new BusinessError("ORDER_NOT_FOUND", "Order not found.", 404);
  }
  if (order.status === "cancelled") {
    throw new BusinessError("ALREADY_CANCELLED", "Order is already cancelled.", 409);
  }

  const now = nowIso();
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE orders
       SET status = 'cancelled',
           cancelled_at = ?,
           refund_amount = ?,
           refund_method = ?,
           refund_reason = ?,
           refunded_at = ?
       WHERE id = ?`
    ).run(
      now,
      order.total,
      order.payment_method,
      reason.trim() || "Order cancelled",
      now,
      orderId
    );

    const updateStock = db.prepare(
      "UPDATE products SET current_stock = ?, updated_at = ? WHERE id = ?"
    );
    const insertMov = db.prepare(
      `INSERT INTO inventory_movements (
        product_id, product_name, movement_type, quantity_change,
        stock_before, stock_after, reference_id, counter_session_id,
        business_date, reason, is_late_entry, created_at
      ) VALUES (?, ?, 'return', ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    );

    for (const item of order.items ?? []) {
      const product = db
        .prepare("SELECT * FROM products WHERE id = ?")
        .get(item.product_id) as Product | undefined;
      if (product) {
        const stockBefore = product.current_stock;
        const stockAfter = stockBefore + item.quantity;
        updateStock.run(stockAfter, now, product.id);
        insertMov.run(
          product.id,
          item.product_name,
          item.quantity,
          stockBefore,
          stockAfter,
          orderId,
          order.counter_session_id,
          order.business_date,
          `Order cancelled: ${reason}`,
          now
        );
      }
    }

    refreshClosedSessionReconciliation(order.counter_session_id);

    writeAuditLog({
      entityType: "order",
      entityId: orderId,
      action: "order_cancelled",
      details: {
        refund_amount: order.total,
        refund_method: order.payment_method,
      },
      counterSessionId: order.counter_session_id,
      businessDate: order.business_date,
      reason,
      createdAt: now,
    });
  });

  tx();
  return getOrderById(orderId)!;
}
export function recordRefund(
  orderId: string,
  params: { amount: number; method: PaymentMethod; reason: string }
): Order {
  const db = getDb();
  const order = getOrderById(orderId);
  if (!order) {
    throw new BusinessError("ORDER_NOT_FOUND", "Order not found.", 404);
  }
  const amount = Number(params.amount);
  if (Number.isNaN(amount) || amount <= 0 || amount > order.total) {
    throw new BusinessError(
      "INVALID_REFUND",
      `Refund amount must be between ₹1 and ₹${order.total}.`
    );
  }
  const reason = params.reason?.trim() || "Customer refund";
  const now = nowIso();

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE orders
       SET refund_amount = ?,
           refund_method = ?,
           refund_reason = ?,
           refunded_at = ?
       WHERE id = ?`
    ).run(amount, params.method, reason, now, orderId);

    refreshClosedSessionReconciliation(order.counter_session_id);

    writeAuditLog({
      entityType: "order",
      entityId: orderId,
      action: "order_refunded",
      details: {
        refund_amount: amount,
        refund_method: params.method,
      },
      counterSessionId: order.counter_session_id,
      businessDate: order.business_date,
      reason,
      createdAt: now,
    });
  });

  tx();
  return getOrderById(orderId)!;
}

export function deleteOrder(orderId: string, reason = "Deleted by owner"): {
  deletedId: string;
} {
  const db = getDb();
  const order = getOrderById(orderId);
  if (!order) {
    throw new BusinessError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  const now = nowIso();
  const tx = db.transaction(() => {
    if (order.status === "completed") {
      const updateStock = db.prepare(
        "UPDATE products SET current_stock = ?, updated_at = ? WHERE id = ?"
      );
      const insertMov = db.prepare(
        `INSERT INTO inventory_movements (
          product_id, product_name, movement_type, quantity_change,
          stock_before, stock_after, reference_id, counter_session_id,
          business_date, reason, is_late_entry, created_at
        ) VALUES (?, ?, 'return', ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      );

      for (const item of order.items ?? []) {
        const product = db
          .prepare("SELECT * FROM products WHERE id = ?")
          .get(item.product_id) as Product | undefined;
        if (product) {
          const stockBefore = product.current_stock;
          const stockAfter = stockBefore + item.quantity;
          updateStock.run(stockAfter, now, product.id);
          insertMov.run(
            product.id,
            item.product_name,
            item.quantity,
            stockBefore,
            stockAfter,
            orderId,
            order.counter_session_id,
            order.business_date,
            `Order deleted: ${reason}`,
            now
          );
        }
      }
    }

    db.prepare("DELETE FROM orders WHERE id = ?").run(orderId);
    refreshClosedSessionReconciliation(order.counter_session_id);

    writeAuditLog({
      entityType: "order",
      entityId: orderId,
      action: "order_deleted",
      details: {
        total: order.total,
        payment_method: order.payment_method,
        status: order.status,
        items: order.items ?? [],
      },
      counterSessionId: order.counter_session_id,
      businessDate: order.business_date,
      reason,
      createdAt: now,
    });
  });

  tx();
  return { deletedId: orderId };
}
