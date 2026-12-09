import crypto from "node:crypto";
import { getDb } from "../db";
import { nowIso } from "../datetime";
import type { AuditLog, BusinessSettings } from "../types";
import { BusinessError, writeAuditLog } from "./sessions";

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(`sorath-pos:${pin}`).digest("hex");
}

export function getSettings(): Omit<BusinessSettings, "pin_hash"> & { has_pin: boolean } {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM business_settings WHERE id = 1")
    .get() as BusinessSettings;
  const { pin_hash, ...rest } = row;
  return {
    ...rest,
    has_pin: Boolean(pin_hash),
  };
}

export function updateSettings(patch: {
  businessName?: string;
  brandName?: string;
  tagline?: string;
  contactNumber?: string;
  businessAddress?: string;
  receiptFooter?: string;
  pinEnabled?: boolean;
  newPin?: string;
}) {
  const db = getDb();
  const current = db
    .prepare("SELECT * FROM business_settings WHERE id = 1")
    .get() as BusinessSettings;

  let nextPinHash = current.pin_hash;
  if (patch.newPin !== undefined && patch.newPin.trim() !== "") {
    if (!/^\d{4,6}$/.test(patch.newPin.trim())) {
      throw new BusinessError("INVALID_PIN", "PIN must be 4 to 6 digits.");
    }
    nextPinHash = hashPin(patch.newPin.trim());
  }

  const pinEnabled =
    patch.pinEnabled !== undefined ? (patch.pinEnabled ? 1 : 0) : current.pin_enabled;
  if (pinEnabled === 1 && !nextPinHash) {
    throw new BusinessError(
      "PIN_REQUIRED",
      "Please set a 4 to 6 digit PIN before enabling PIN lock."
    );
  }

  const now = nowIso();
  db.prepare(
    `UPDATE business_settings
     SET business_name = ?, brand_name = ?, tagline = ?, contact_number = ?,
         business_address = ?, receipt_footer = ?, pin_enabled = ?, pin_hash = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    patch.businessName?.trim() || current.business_name,
    patch.brandName?.trim() || current.brand_name,
    patch.tagline?.trim() || current.tagline,
    patch.contactNumber?.trim() || current.contact_number,
    patch.businessAddress?.trim() || current.business_address,
    patch.receiptFooter?.trim() || current.receipt_footer,
    pinEnabled,
    nextPinHash,
    now
  );

  writeAuditLog({
    entityType: "settings",
    entityId: "1",
    action: "settings_updated",
    details: { pin_enabled: Boolean(pinEnabled) },
    createdAt: now,
  });

  return getSettings();
}

export function verifyPin(pin: string): boolean {
  const db = getDb();
  const current = db
    .prepare("SELECT pin_enabled, pin_hash FROM business_settings WHERE id = 1")
    .get() as { pin_enabled: number; pin_hash: string | null };
  if (!current.pin_enabled || !current.pin_hash) return true;
  return hashPin(pin.trim()) === current.pin_hash;
}

export function listAuditLogs(limit = 100): AuditLog[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit) as AuditLog[];
}

export function exportFullBackup() {
  const db = getDb();
  const tables = [
    "product_categories",
    "products",
    "counter_sessions",
    "orders",
    "order_items",
    "expenses",
    "inventory_movements",
    "cash_adjustments",
    "business_settings",
    "audit_logs",
  ] as const;

  const data: Record<string, Record<string, unknown>[]> = {};
  for (const t of tables) {
    data[t] = db.prepare(`SELECT * FROM ${t}`).all() as Record<string, unknown>[];
  }

  return {
    app: "SORATH_POS",
    version: 1,
    exported_at: nowIso(),
    data,
  };
}

export function restoreFullBackup(payload: {
  app?: string;
  data?: Record<string, Record<string, unknown>[]>;
}) {
  if (!payload || payload.app !== "SORATH_POS" || !payload.data) {
    throw new BusinessError("INVALID_BACKUP", "Invalid SORATH POS backup file.");
  }
  const db = getDb();
  const d = payload.data;

  const tx = db.transaction(() => {
    db.pragma("foreign_keys = OFF");
    const clearOrder = [
      "audit_logs",
      "cash_adjustments",
      "inventory_movements",
      "expenses",
      "order_items",
      "orders",
      "counter_sessions",
      "products",
      "product_categories",
      "business_settings",
    ];
    for (const table of clearOrder) {
      db.prepare(`DELETE FROM ${table}`).run();
    }

    const insertOrder = [
      "business_settings",
      "product_categories",
      "products",
      "counter_sessions",
      "orders",
      "order_items",
      "expenses",
      "inventory_movements",
      "cash_adjustments",
      "audit_logs",
    ];

    for (const table of insertOrder) {
      const rows = d[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      const cols = Object.keys(rows[0]);
      const placeholders = cols.map(() => "?").join(",");
      const stmt = db.prepare(
        `INSERT INTO ${table} (${cols.join(",")}) VALUES (${placeholders})`
      );
      for (const row of rows) {
        stmt.run(...cols.map((c) => row[c] ?? null));
      }
    }

    db.pragma("foreign_keys = ON");
    writeAuditLog({
      entityType: "backup",
      entityId: "restore",
      action: "backup_restored",
      details: { restored_at: nowIso() },
    });
  });

  tx();
  return { ok: true };
}
