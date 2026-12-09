import Database from "better-sqlite3";
import path from "node:path";

const DB_PATH = process.env.SORATH_DB_PATH || path.join(process.cwd(), "data", "sorath.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

for (const table of ["counter_sessions", "orders", "expenses", "cash_adjustments", "audit_logs"]) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === "created_by")) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN created_by TEXT DEFAULT 'Jeel'`);
  }
}

// Exact 14 rows from attached Excel sheet "Expenses"
// [dateDDMMYYYY, timeStr, title, category, amount, notes, user, createdAt]
const EXPENSE_ROWS = [
  ["08/12/2026","1:40 PM","4L milk","Milk & Dairy",272,"","Meet","2026-12-09T08:10:26.791+00:00"],
  ["07/12/2026","1:39 PM","Badam katri + draksh","Khajur & Dry Fruits",260,"","Meet","2026-12-09T08:09:59.414+00:00"],
  ["06/12/2026","1:39 PM","Soda","Staff & Wages",60,"","Meet","2026-12-09T08:09:18.915+00:00"],
  ["06/12/2026","1:39 PM","Dosa Utapam","Staff & Wages",250,"","Meet","2026-12-09T08:09:07.317+00:00"],
  ["06/12/2026","1:38 PM","Lighter plastic duba","Packaging & Cups",150,"","Meet","2026-12-09T08:08:50.008+00:00"],
  ["06/12/2026","1:38 PM","Disposable Item","Packaging & Cups",400,"Cup thabdi plate","Meet","2026-12-09T08:08:23.116+00:00"],
  ["06/12/2026","1:37 PM","Veg Puff","Staff & Wages",160,"","Meet","2026-12-09T08:07:46.63+00:00"],
  ["06/12/2026","1:36 PM","Khajur","Khajur & Dry Fruits",800,"","Meet","2026-12-09T08:06:48.309+00:00"],
  ["05/12/2026","1:35 PM","Bhajiya (bajrang)","Staff & Wages",1500,"1st day bhajiya","Meet","2026-12-09T08:05:57.126+00:00"],
  ["05/12/2026","1:34 PM","Kadai (bakadiyu)","Other",900,"","Meet","2026-12-09T08:04:10.031+00:00"],
  ["05/12/2026","1:33 PM","Gas cylinder","Gas & Electricity",2200,"1000 diposit","Meet","2026-12-09T08:03:28.344+00:00"],
  ["05/12/2026","1:32 PM","Dhaknu (sibu)","Other",190,"","Meet","2026-12-09T08:02:18.778+00:00"],
  ["05/12/2026","1:30 PM","Thabdi 500 gram","Milk & Dairy",290,"Thabdi 500 gram","Meet","2026-12-09T08:00:43.45+00:00"],
  ["05/12/2026","1:30 PM","Disposable items","Packaging & Cups",530,"","Meet","2026-12-09T08:00:11.245+00:00"],
];

function toIsoDate(ddmmyyyy) {
  const [dd, mm, yyyy] = ddmmyyyy.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

const tx = db.transaction(() => {
  let inserted = 0;
  const touchedSessions = new Set();

  EXPENSE_ROWS.forEach((row, idx) => {
    const [dateDDMM, , title, category, amount, notes, user, createdAt] = row;
    const businessDate = toIsoDate(dateDDMM);
    const compact = businessDate.replace(/-/g, "");
    const sessionId = `SES-${compact}-HIST`;
    const expId = `EXP-${compact}-${String(idx + 1).padStart(3, "0")}-IMP`;

    const exists = db.prepare("SELECT id FROM expenses WHERE id = ?").get(expId);
    if (exists) return;

    db.prepare(
      `INSERT INTO expenses (
        id, title, amount, category, payment_method, description,
        receipt_attachment, counter_session_id, business_date, created_at,
        is_late_entry, late_entry_reason, created_by, updated_at
      ) VALUES (?, ?, ?, ?, 'Cash', ?, NULL, ?, ?, ?, 0, NULL, ?, ?)`
    ).run(
      expId,
      title,
      amount,
      category,
      notes || null,
      sessionId,
      businessDate,
      createdAt,
      user || "Meet",
      createdAt
    );

    touchedSessions.add(sessionId);
    inserted++;
  });

  // Update historical session expected cash
  for (const sid of touchedSessions) {
    const salesRow = db
      .prepare(
        "SELECT COALESCE(SUM(total), 0) as cash_sales FROM orders WHERE counter_session_id = ? AND status = 'completed' AND payment_method = 'Cash'"
      )
      .get(sid);
    const expRow = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as cash_exp FROM expenses WHERE counter_session_id = ? AND payment_method = 'Cash'"
      )
      .get(sid);
    const expected = Number(salesRow.cash_sales) - Number(expRow.cash_exp);
    db.prepare(
      "UPDATE counter_sessions SET expected_closing_cash = ?, actual_closing_cash = ?, cash_difference = 0 WHERE id = ?"
    ).run(expected, expected, sid);
  }

  db.prepare(
    `INSERT INTO audit_logs (
      entity_type, entity_id, action, details_json, is_late_entry, reason, created_by, created_at
    ) VALUES ('migration', 'excel-expenses', 'historical_expenses_imported', ?, 0, 'Imported 14 expenses from Sorath Excel export', 'Meet', ?)`
  ).run(JSON.stringify({ inserted }), new Date().toISOString());

  return { inserted };
});

const res = tx();
console.log("Expenses import complete:", res);
