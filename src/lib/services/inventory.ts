import { getDb } from "../db";
import { nowIso } from "../datetime";
import type { InventoryMovement, Product, ProductCategory } from "../types";
import {
  BusinessError,
  getActiveSession,
  getSessionById,
  writeAuditLog,
} from "./sessions";

export function listCategories(): ProductCategory[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM product_categories ORDER BY sort_order ASC, name ASC")
    .all() as ProductCategory[];
}

export function createCategory(name: string): ProductCategory {
  const db = getDb();
  const trimmed = name.trim();
  if (!trimmed) {
    throw new BusinessError("INVALID_CATEGORY", "Category name is required.");
  }
  const existing = db
    .prepare("SELECT * FROM product_categories WHERE LOWER(name) = LOWER(?)")
    .get(trimmed) as ProductCategory | undefined;
  if (existing) {
    throw new BusinessError("DUPLICATE_CATEGORY", "Category already exists.", 409);
  }
  const now = nowIso();
  const res = db
    .prepare(
      "INSERT INTO product_categories (name, sort_order, created_at) VALUES (?, 99, ?)"
    )
    .run(trimmed, now);
  return db
    .prepare("SELECT * FROM product_categories WHERE id = ?")
    .get(res.lastInsertRowid) as ProductCategory;
}

export function listProducts(includeArchived = false): Product[] {
  const db = getDb();
  const where = includeArchived ? "" : "WHERE p.is_archived = 0";
  return db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN product_categories c ON p.category_id = c.id
       ${where}
       ORDER BY p.is_active DESC, c.sort_order ASC, p.id ASC`
    )
    .all() as Product[];
}

export function createProduct(params: {
  name: string;
  categoryId?: number | null;
  sellingPrice: number;
  imageUrl?: string;
  initialStock?: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}): Product {
  const db = getDb();
  const name = params.name?.trim();
  if (!name) throw new BusinessError("INVALID_NAME", "Product name is required.");
  const price = Number(params.sellingPrice);
  if (Number.isNaN(price) || price < 0) {
    throw new BusinessError("INVALID_PRICE", "Selling price must be 0 or greater.");
  }
  const initialStock = Math.max(0, Math.floor(Number(params.initialStock ?? 0)));
  const threshold = Math.max(0, Math.floor(Number(params.lowStockThreshold ?? 5)));
  const now = nowIso();

  let newId = 0;
  const tx = db.transaction(() => {
    const res = db
      .prepare(
        `INSERT INTO products (
          name, category_id, selling_price, image_url,
          current_stock, opening_stock, low_stock_threshold,
          is_active, is_archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        name,
        params.categoryId ?? null,
        price,
        params.imageUrl?.trim() || "/products/khajur-doodh.jpg",
        initialStock,
        initialStock,
        threshold,
        params.isActive === false ? 0 : 1,
        now,
        now
      );
    newId = Number(res.lastInsertRowid);

    if (initialStock > 0) {
      db.prepare(
        `INSERT INTO inventory_movements (
          product_id, product_name, movement_type, quantity_change,
          stock_before, stock_after, reference_id, counter_session_id,
          business_date, reason, is_late_entry, created_at
        ) VALUES (?, ?, 'opening', ?, 0, ?, NULL, NULL, NULL, 'Product created with opening stock', 0, ?)`
      ).run(newId, name, initialStock, initialStock, now);
    }

    writeAuditLog({
      entityType: "product",
      entityId: String(newId),
      action: "product_created",
      details: { name, selling_price: price, initial_stock: initialStock },
      createdAt: now,
    });
  });

  tx();
  return db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p LEFT JOIN product_categories c ON p.category_id = c.id
       WHERE p.id = ?`
    )
    .get(newId) as Product;
}

export function updateProduct(
  id: number,
  patch: {
    name?: string;
    categoryId?: number | null;
    sellingPrice?: number;
    imageUrl?: string;
    lowStockThreshold?: number;
    isActive?: boolean;
    isArchived?: boolean;
  }
): Product {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as
    | Product
    | undefined;
  if (!existing) {
    throw new BusinessError("PRODUCT_NOT_FOUND", "Product not found.", 404);
  }

  const name = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!name) throw new BusinessError("INVALID_NAME", "Product name is required.");

  const sellingPrice =
    patch.sellingPrice !== undefined ? Number(patch.sellingPrice) : existing.selling_price;
  if (Number.isNaN(sellingPrice) || sellingPrice < 0) {
    throw new BusinessError("INVALID_PRICE", "Selling price must be 0 or greater.");
  }

  const now = nowIso();
  db.prepare(
    `UPDATE products
     SET name = ?, category_id = ?, selling_price = ?, image_url = ?,
         low_stock_threshold = ?, is_active = ?, is_archived = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    name,
    patch.categoryId !== undefined ? patch.categoryId : existing.category_id,
    sellingPrice,
    patch.imageUrl !== undefined ? patch.imageUrl : existing.image_url,
    patch.lowStockThreshold !== undefined
      ? Math.max(0, Math.floor(Number(patch.lowStockThreshold)))
      : existing.low_stock_threshold,
    patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active,
    patch.isArchived !== undefined ? (patch.isArchived ? 1 : 0) : existing.is_archived,
    now,
    id
  );

  writeAuditLog({
    entityType: "product",
    entityId: String(id),
    action: "product_updated",
    details: { name, selling_price: sellingPrice },
    createdAt: now,
  });

  return db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p LEFT JOIN product_categories c ON p.category_id = c.id
       WHERE p.id = ?`
    )
    .get(id) as Product;
}

export function adjustInventory(params: {
  productId: number;
  movementType: "stock_added" | "adjustment" | "return";
  quantityChange: number;
  reason: string;
  historicalSessionId?: string;
  lateEntryReason?: string;
}): Product {
  const db = getDb();
  const product = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(params.productId) as Product | undefined;
  if (!product) {
    throw new BusinessError("PRODUCT_NOT_FOUND", "Product not found.", 404);
  }

  const qtyChange = Math.trunc(Number(params.quantityChange));
  if (!qtyChange || Number.isNaN(qtyChange)) {
    throw new BusinessError("INVALID_QTY", "Quantity change cannot be 0.");
  }

  const reason = params.reason?.trim();
  if (!reason) {
    throw new BusinessError("REASON_REQUIRED", "A reason is required for stock adjustments.");
  }

  let sessionId: string | null = null;
  let businessDate: string | null = null;
  let isLateEntry = false;

  if (params.historicalSessionId) {
    const hist = getSessionById(params.historicalSessionId);
    if (!hist || hist.status !== "closed") {
      throw new BusinessError(
        "INVALID_HISTORICAL_SESSION",
        "Historical inventory adjustment must target a closed session."
      );
    }
    const lateReason = params.lateEntryReason?.trim() || reason;
    if (!lateReason) {
      throw new BusinessError("LATE_REASON_REQUIRED", "Late entry reason is required.");
    }
    sessionId = hist.id;
    businessDate = hist.business_date;
    isLateEntry = true;
  } else {
    const active = getActiveSession();
    if (active) {
      sessionId = active.id;
      businessDate = active.business_date;
    }
  }

  const stockBefore = product.current_stock;
  const stockAfter = stockBefore + qtyChange;
  if (stockAfter < 0) {
    throw new BusinessError(
      "NEGATIVE_STOCK",
      `Stock cannot go below 0 (current: ${stockBefore}, change: ${qtyChange}).`
    );
  }

  const now = nowIso();
  const tx = db.transaction(() => {
    db.prepare("UPDATE products SET current_stock = ?, updated_at = ? WHERE id = ?").run(
      stockAfter,
      now,
      product.id
    );

    db.prepare(
      `INSERT INTO inventory_movements (
        product_id, product_name, movement_type, quantity_change,
        stock_before, stock_after, reference_id, counter_session_id,
        business_date, reason, is_late_entry, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`
    ).run(
      product.id,
      product.name,
      params.movementType,
      qtyChange,
      stockBefore,
      stockAfter,
      sessionId,
      businessDate,
      isLateEntry ? `Late Entry: ${params.lateEntryReason || reason}` : reason,
      isLateEntry ? 1 : 0,
      now
    );

    if (isLateEntry && sessionId) {
      db.prepare(
        "UPDATE counter_sessions SET has_late_adjustments = 1 WHERE id = ?"
      ).run(sessionId);
    }

    writeAuditLog({
      entityType: "inventory",
      entityId: String(product.id),
      action: isLateEntry ? "late_inventory_adjustment" : "inventory_adjustment",
      details: {
        product_name: product.name,
        movement_type: params.movementType,
        quantity_change: qtyChange,
        stock_before: stockBefore,
        stock_after: stockAfter,
      },
      counterSessionId: sessionId,
      businessDate,
      isLateEntry,
      reason: params.lateEntryReason || reason,
      createdAt: now,
    });
  });

  tx();
  return db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p LEFT JOIN product_categories c ON p.category_id = c.id
       WHERE p.id = ?`
    )
    .get(product.id) as Product;
}

export function listInventoryMovements(
  productId?: number,
  limit = 100
): InventoryMovement[] {
  const db = getDb();
  if (productId) {
    return db
      .prepare(
        "SELECT * FROM inventory_movements WHERE product_id = ? ORDER BY created_at DESC, id DESC LIMIT ?"
      )
      .all(productId, limit) as InventoryMovement[];
  }
  return db
    .prepare(
      "SELECT * FROM inventory_movements ORDER BY created_at DESC, id DESC LIMIT ?"
    )
    .all(limit) as InventoryMovement[];
}
