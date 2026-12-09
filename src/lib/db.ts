import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { nowIso } from "./datetime";

let cachedDb: Database.Database | null = null;
let cachedPath: string | null = null;

export function getDbPath(): string {
  if (process.env.SORATH_DB_PATH) {
    return process.env.SORATH_DB_PATH;
  }
  if (process.env.VERCEL === "1") {
    return "/tmp/sorath.db";
  }
  return path.join(process.cwd(), "data", "sorath.db");
}

export function getDb(): Database.Database {
  const targetPath = getDbPath();
  if (cachedDb && cachedPath === targetPath) {
    return cachedDb;
  }
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore close errors
    }
    cachedDb = null;
  }

  if (targetPath !== ":memory:") {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(targetPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  initializeDatabase(db);
  cachedDb = db;
  cachedPath = targetPath;
  return db;
}

export function resetDbCacheForTests(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
  }
  cachedDb = null;
  cachedPath = null;
}

export function initializeDatabase(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS product_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_id INTEGER REFERENCES product_categories(id) ON DELETE SET NULL,
      selling_price REAL NOT NULL CHECK (selling_price >= 0),
      image_url TEXT NOT NULL DEFAULT '/products/khajur-doodh.jpg',
      current_stock INTEGER NOT NULL DEFAULT 0,
      opening_stock INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS counter_sessions (
      id TEXT PRIMARY KEY,
      business_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
      opened_at TEXT NOT NULL,
      closed_at TEXT,
      opening_cash REAL NOT NULL DEFAULT 0,
      actual_closing_cash REAL,
      expected_closing_cash REAL,
      cash_difference REAL,
      opening_notes TEXT,
      closing_notes TEXT,
      original_closing_report_json TEXT,
      has_late_adjustments INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_status ON counter_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_sessions_business_date ON counter_sessions(business_date);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      client_request_id TEXT UNIQUE,
      counter_session_id TEXT NOT NULL REFERENCES counter_sessions(id),
      business_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('Cash', 'UPI')),
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
      refund_amount REAL NOT NULL DEFAULT 0,
      refund_method TEXT CHECK (refund_method IN ('Cash', 'UPI') OR refund_method IS NULL),
      refund_reason TEXT,
      refunded_at TEXT,
      cancelled_at TEXT,
      is_late_entry INTEGER NOT NULL DEFAULT 0,
      late_entry_reason TEXT,
      notes TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_orders_session ON orders(counter_session_id);
    CREATE INDEX IF NOT EXISTS idx_orders_business_date ON orders(business_date);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total REAL NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount >= 0),
      category TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('Cash', 'UPI')),
      description TEXT,
      receipt_attachment TEXT,
      counter_session_id TEXT NOT NULL REFERENCES counter_sessions(id),
      business_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_late_entry INTEGER NOT NULL DEFAULT 0,
      late_entry_reason TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_session ON expenses(counter_session_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON expenses(business_date);

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      movement_type TEXT NOT NULL CHECK (movement_type IN ('opening', 'stock_added', 'sale', 'return', 'adjustment')),
      quantity_change INTEGER NOT NULL,
      stock_before INTEGER NOT NULL,
      stock_after INTEGER NOT NULL,
      reference_id TEXT,
      counter_session_id TEXT,
      business_date TEXT,
      reason TEXT,
      is_late_entry INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_inv_mov_product ON inventory_movements(product_id);

    CREATE TABLE IF NOT EXISTS cash_adjustments (
      id TEXT PRIMARY KEY,
      counter_session_id TEXT NOT NULL REFERENCES counter_sessions(id),
      business_date TEXT NOT NULL,
      adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('cash_added', 'cash_withdrawn')),
      amount REAL NOT NULL CHECK (amount > 0),
      reason TEXT NOT NULL,
      is_late_entry INTEGER NOT NULL DEFAULT 0,
      late_entry_reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cash_adj_session ON cash_adjustments(counter_session_id);

    CREATE TABLE IF NOT EXISTS business_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      business_address TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
      receipt_footer TEXT NOT NULL,
      pin_enabled INTEGER NOT NULL DEFAULT 0,
      pin_hash TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL,
      counter_session_id TEXT,
      business_date TEXT,
      is_late_entry INTEGER NOT NULL DEFAULT 0,
      reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS idx_audit_session ON audit_logs(counter_session_id);
  `);

  ensureCreatedByColumns(db);
  seedInitialData(db);
}

function ensureCreatedByColumns(db: Database.Database): void {
  const tables = [
    "counter_sessions",
    "orders",
    "expenses",
    "cash_adjustments",
    "audit_logs",
  ];
  for (const table of tables) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
      name: string;
    }>;
    if (!cols.some((c) => c.name === "created_by")) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN created_by TEXT DEFAULT 'Jeel'`);
    }
  }
  // Backfill imported Excel orders tagged with Meet
  db.exec(
    `UPDATE orders SET created_by = 'Meet' WHERE notes LIKE '%User: Meet%' AND (created_by IS NULL OR created_by = 'Jeel')`
  );
}

function seedInitialData(db: Database.Database): void {
  const now = nowIso();

  const settingsCount = db
    .prepare("SELECT COUNT(*) as count FROM business_settings")
    .get() as { count: number };

  if (settingsCount.count === 0) {
    db.prepare(
      `INSERT INTO business_settings (
        id, business_name, brand_name, tagline, contact_number,
        business_address, currency, timezone, date_format,
        receipt_footer, pin_enabled, pin_hash, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, 'INR', 'Asia/Kolkata', 'DD/MM/YYYY', ?, 0, NULL, ?)`
    ).run(
      "SORATH KHAJUR DOODH",
      "SORATH",
      "Farms to Family",
      "+91 85303 65218",
      "Sorath Dairy Farm, Gujarat",
      "Thank you for choosing SORATH! Farms to Family.",
      now
    );
  }

  const catCount = db
    .prepare("SELECT COUNT(*) as count FROM product_categories")
    .get() as { count: number };

  if (catCount.count === 0) {
    const insertCat = db.prepare(
      "INSERT INTO product_categories (name, sort_order, created_at) VALUES (?, ?, ?)"
    );
    insertCat.run("Khajur Doodh", 1, now);
    insertCat.run("Thabdi & Sweets", 2, now);
    insertCat.run("Extras", 3, now);
  }

  const prodCount = db
    .prepare("SELECT COUNT(*) as count FROM products")
    .get() as { count: number };

  if (prodCount.count === 0) {
    const cats = db
      .prepare("SELECT id, name FROM product_categories")
      .all() as Array<{ id: number; name: string }>;
    const catMap = new Map(cats.map((c) => [c.name, c.id]));

    const initialProducts = [
      {
        name: "Khajur Doodh",
        category: "Khajur Doodh",
        price: 50,
        image: "/products/khajur-doodh.jpg",
        stock: 50,
        threshold: 10,
      },
      {
        name: "Khajur Thabdi Doodh",
        category: "Khajur Doodh",
        price: 60,
        image: "/products/khajur-doodh.jpg",
        stock: 50,
        threshold: 10,
      },
      {
        name: "Khajur Dry Fruits Doodh",
        category: "Khajur Doodh",
        price: 70,
        image: "/products/special-khajur-doodh.jpg",
        stock: 50,
        threshold: 10,
      },
      {
        name: "Special Khajur Doodh",
        category: "Khajur Doodh",
        price: 90,
        image: "/products/special-khajur-doodh.jpg",
        stock: 40,
        threshold: 8,
      },
      {
        name: "Thabdi Plate",
        category: "Thabdi & Sweets",
        price: 80,
        image: "/products/thabdi-plate.jpg",
        stock: 30,
        threshold: 5,
      },
      {
        name: "Extra Thabdi",
        category: "Extras",
        price: 20,
        image: "/products/thabdi-dryfruits-bowl.jpg",
        stock: 60,
        threshold: 10,
      },
    ];

    const insertProd = db.prepare(
      `INSERT INTO products (
        name, category_id, selling_price, image_url,
        current_stock, opening_stock, low_stock_threshold,
        is_active, is_archived, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`
    );

    const insertMov = db.prepare(
      `INSERT INTO inventory_movements (
        product_id, product_name, movement_type, quantity_change,
        stock_before, stock_after, reference_id, counter_session_id,
        business_date, reason, is_late_entry, created_at
      ) VALUES (?, ?, 'opening', ?, 0, ?, NULL, NULL, NULL, 'Initial opening stock', 0, ?)`
    );

    for (const p of initialProducts) {
      const res = insertProd.run(
        p.name,
        catMap.get(p.category) ?? null,
        p.price,
        p.image,
        p.stock,
        p.stock,
        p.threshold,
        now,
        now
      );
      insertMov.run(res.lastInsertRowid, p.name, p.stock, p.stock, now);
    }
  }
}
