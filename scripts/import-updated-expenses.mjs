import Database from "better-sqlite3";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DB_PATH = process.env.SORATH_DB_PATH || path.join(process.cwd(), "data", "sorath.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!SUPA_URL || !SUPA_KEY) {
  throw new Error("Missing Supabase env vars in .env.local");
}
const sb = createClient(SUPA_URL, SUPA_KEY);

// Pull counter_sessions from Supabase first so live open sessions exist locally
const { data: remoteSessions, error: sesErr } = await sb.from("counter_sessions").select("*");
if (sesErr) throw sesErr;
if (remoteSessions?.length) {
  const upsertSes = db.prepare(
    `INSERT INTO counter_sessions (
      id, business_date, opened_at, closed_at, status, opening_cash,
      expected_closing_cash, actual_closing_cash, cash_difference,
      opening_notes, closing_notes, has_late_adjustments, created_by, created_at
    ) VALUES (
      @id, @business_date, @opened_at, @closed_at, @status, @opening_cash,
      @expected_closing_cash, @actual_closing_cash, @cash_difference,
      @opening_notes, @closing_notes, @has_late_adjustments, @created_by, @created_at
    )
    ON CONFLICT(id) DO UPDATE SET
      status = excluded.status,
      closed_at = excluded.closed_at,
      expected_closing_cash = excluded.expected_closing_cash,
      actual_closing_cash = excluded.actual_closing_cash,
      cash_difference = excluded.cash_difference`
  );
  db.transaction(() => {
    for (const s of remoteSessions) {
      upsertSes.run({ ...s, created_at: s.created_at ?? s.opened_at });
    }
  })();
}

// All 47 rows from the attached Expenses Excel sheet
// [dateDDMMYYYY, timeStr, title, category, amount, notes, user, createdAt]
const EXPENSE_ROWS = [
  ["09/12/2026","4:23 PM","Soda","Other",40,"jeel meet dhruvik raj","Jeel","2026-12-09T10:53:08.12+00:00"],
  ["08/12/2026","4:22 PM","Other","Other",40,"","Jeel","2026-12-09T10:52:32.42+00:00"],
  ["08/12/2026","4:21 PM","Milk + Power","Milk & Dairy",131,"","Jeel","2026-12-09T10:51:40.92+00:00"],
  ["08/12/2026","4:21 PM","Garbage bag","Packaging & Cups",50,"","Jeel","2026-12-09T10:51:23.753+00:00"],
  ["08/12/2026","4:21 PM","water","Milk & Dairy",30,"druvik","Jeel","2026-12-09T10:51:03.604+00:00"],
  ["08/12/2026","4:20 PM","Milk","Milk & Dairy",824,"druvik","Jeel","2026-12-09T10:50:46.303+00:00"],
  ["08/12/2026","4:19 PM","Thabdi 6kg","Milk & Dairy",1500,"","Jeel","2026-12-09T10:49:24.188+00:00"],
  ["08/12/2026","4:17 PM","Sugar","Sugar & Spices",130,"","Jeel","2026-12-09T10:47:08.138+00:00"],
  ["08/12/2026","4:16 PM","Milk 2L","Milk & Dairy",148,"","Jeel","2026-12-09T10:46:46.154+00:00"],
  ["08/12/2026","4:16 PM","Milk 3L","Milk & Dairy",222,"","Jeel","2026-12-09T10:46:27.271+00:00"],
  ["08/12/2026","4:16 PM","milk","Milk & Dairy",50,"dhruvik ke nakhya ta e pachha aapya","Jeel","2026-12-09T10:46:03.921+00:00"],
  ["08/12/2026","4:15 PM","Milk","Milk & Dairy",111,"","Jeel","2026-12-09T10:45:43.171+00:00"],
  ["08/12/2026","4:15 PM","Cash","Other",50,"","Jeel","2026-12-09T10:45:20.905+00:00"],
  ["08/12/2026","4:15 PM","Khajur 1 kg","Khajur & Dry Fruits",215,"","Jeel","2026-12-09T10:45:07.255+00:00"],
  ["08/12/2026","1:40 PM","4L milk","Milk & Dairy",272,"","Meet","2026-12-09T08:10:26.791+00:00"],
  ["07/12/2026","4:18 PM","cups chamchi","Packaging & Cups",380,"","Jeel","2026-12-09T10:48:03.404+00:00"],
  ["07/12/2026","4:17 PM","Milk","Milk & Dairy",370,"","Jeel","2026-12-09T10:47:25.921+00:00"],
  ["07/12/2026","4:14 PM","Coin","Other",232,"","Jeel","2026-12-09T10:44:41.238+00:00"],
  ["07/12/2026","4:13 PM","Katar","Staff & Wages",110,"","Jeel","2026-12-09T10:43:22.772+00:00"],
  ["07/12/2026","4:10 PM","Glass Papers","Packaging & Cups",270,"","Jeel","2026-12-09T10:40:57.522+00:00"],
  ["07/12/2026","1:39 PM","Badam katri + draksh","Khajur & Dry Fruits",260,"","Meet","2026-12-09T08:09:59.414+00:00"],
  ["06/12/2026","4:12 PM","MIlk","Milk & Dairy",150,"","Jeel","2026-12-09T10:42:16.788+00:00"],
  ["06/12/2026","4:09 PM","Khajur","Khajur & Dry Fruits",100,"","Jeel","2026-12-09T10:39:18.955+00:00"],
  ["06/12/2026","4:09 PM","Dalwada","Other",100,"food me and meet","Jeel","2026-12-09T10:39:00.254+00:00"],
  ["06/12/2026","1:39 PM","Soda","Staff & Wages",60,"","Meet","2026-12-09T08:09:18.915+00:00"],
  ["06/12/2026","1:39 PM","Dosa Utapam","Staff & Wages",250,"","Meet","2026-12-09T08:09:07.317+00:00"],
  ["06/12/2026","1:38 PM","Lighter plastic duba","Packaging & Cups",150,"","Meet","2026-12-09T08:08:50.008+00:00"],
  ["06/12/2026","1:38 PM","Disposable Item","Packaging & Cups",400,"Cup thabdi plate","Meet","2026-12-09T08:08:23.116+00:00"],
  ["06/12/2026","1:37 PM","Veg Puff","Staff & Wages",160,"","Meet","2026-12-09T08:07:46.63+00:00"],
  ["06/12/2026","1:36 PM","Khajur","Khajur & Dry Fruits",800,"","Meet","2026-12-09T08:06:48.309+00:00"],
  ["05/12/2026","4:14 PM","Zankar Shagoon","Other",102,"","Jeel","2026-12-09T10:44:21.555+00:00"],
  ["05/12/2026","4:08 PM","Milk","Milk & Dairy",68,"","Jeel","2026-12-09T10:38:29.106+00:00"],
  ["05/12/2026","4:08 PM","Blender","Staff & Wages",200,"","Jeel","2026-12-09T10:38:10.29+00:00"],
  ["05/12/2026","4:07 PM","Milk","Milk & Dairy",518,"","Jeel","2026-12-09T10:37:53.424+00:00"],
  ["05/12/2026","4:07 PM","Thabdi + Gas Parcel Bus Charge","Other",150,"","Jeel","2026-12-09T10:37:29.891+00:00"],
  ["05/12/2026","1:35 PM","Bhajiya (bajrang)","Staff & Wages",1500,"1st day bhajiya","Meet","2026-12-09T08:05:57.126+00:00"],
  ["05/12/2026","1:34 PM","Kadai (bakadiyu)","Other",900,"","Meet","2026-12-09T08:04:10.031+00:00"],
  ["05/12/2026","1:33 PM","Gas cylinder","Gas & Electricity",2200,"1000 diposit","Meet","2026-12-09T08:03:28.344+00:00"],
  ["05/12/2026","1:32 PM","Dhaknu (sibu)","Other",190,"","Meet","2026-12-09T08:02:18.778+00:00"],
  ["05/12/2026","1:30 PM","Thabdi 500 gram","Milk & Dairy",290,"Thabdi 500 gram","Meet","2026-12-09T08:00:43.45+00:00"],
  ["05/12/2026","1:30 PM","Disposable items","Packaging & Cups",530,"","Meet","2026-12-09T08:00:11.245+00:00"],
  ["04/12/2026","4:12 PM","Cutter","Staff & Wages",80,"","Jeel","2026-12-09T10:42:57.788+00:00"],
  ["04/12/2026","4:11 PM","D Mast","Khajur & Dry Fruits",1536,"","Jeel","2026-12-09T10:41:57.472+00:00"],
  ["04/12/2026","4:10 PM","Milk Khajur","Other",70,"","Jeel","2026-12-09T10:40:29.672+00:00"],
  ["04/12/2026","4:10 PM","Chari","Staff & Wages",30,"","Jeel","2026-12-09T10:40:11.572+00:00"],
  ["04/12/2026","4:09 PM","Milk Khajur","Other",65,"jeel meet","Jeel","2026-12-09T10:39:47.406+00:00"],
  ["03/12/2026","4:11 PM","Milk Khajur","Other",140,"jeel meet","Jeel","2026-12-09T10:41:19.955+00:00"],
];

function toIsoDate(ddmmyyyy) {
  const [dd, mm, yyyy] = ddmmyyyy.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

function getOrCreateSession(businessDate) {
  // Prefer an open session on that date, else an existing session on that date, else create HIST session
  const existing = db
    .prepare(
      "SELECT id, status FROM counter_sessions WHERE business_date = ? ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, opened_at DESC LIMIT 1"
    )
    .get(businessDate);
  if (existing) return existing.id;

  const compact = businessDate.replace(/-/g, "");
  const histId = `SES-${compact}-HIST`;
  const openedAt = `${businessDate}T14:30:00.000Z`;
  const closedAt = `${businessDate}T19:30:00.000Z`;
  db.prepare(
    `INSERT INTO counter_sessions (
      id, business_date, opened_at, closed_at, status, opening_cash,
      expected_closing_cash, actual_closing_cash, cash_difference,
      opening_notes, closing_notes, has_late_adjustments, created_by, created_at
    ) VALUES (?, ?, ?, ?, 'closed', 0, 0, 0, 0, 'Historical expense session', 'Auto-created from Excel import', 0, 'Jeel', ?)`
  ).run(histId, businessDate, openedAt, closedAt, openedAt);
  return histId;
}

const tx = db.transaction(() => {
  let inserted = 0;
  let updated = 0;
  const touchedHistSessions = new Set();

  EXPENSE_ROWS.forEach((row, idx) => {
    const [dateDDMM, , title, category, amount, notes, user, createdAt] = row;
    const businessDate = toIsoDate(dateDDMM);
    const compact = businessDate.replace(/-/g, "");
    const sessionId = getOrCreateSession(businessDate);

    // Check if an identical expense already exists by (business_date, title, amount, created_by)
    const existing = db
      .prepare(
        "SELECT id, counter_session_id FROM expenses WHERE business_date = ? AND title = ? AND amount = ? AND COALESCE(created_by, 'Jeel') = ? LIMIT 1"
      )
      .get(businessDate, title, amount, user || "Jeel");

    if (existing) {
      db.prepare(
        "UPDATE expenses SET category = ?, description = ?, created_at = ?, updated_at = ? WHERE id = ?"
      ).run(category, notes || null, createdAt, createdAt, existing.id);
      if (existing.counter_session_id.endsWith("-HIST")) {
        touchedHistSessions.add(existing.counter_session_id);
      }
      updated++;
      return;
    }

    const expId = `EXP-${compact}-${String(idx + 1).padStart(3, "0")}-XL`;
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
      user || "Jeel",
      createdAt
    );

    if (sessionId.endsWith("-HIST")) {
      touchedHistSessions.add(sessionId);
    }
    inserted++;
  });

  // Recalculate expected/actual closing cash for closed HIST sessions
  for (const sid of touchedHistSessions) {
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
    const ses = db.prepare("SELECT opening_cash FROM counter_sessions WHERE id = ?").get(sid);
    const expected = Number(ses?.opening_cash ?? 0) + Number(salesRow.cash_sales) - Number(expRow.cash_exp);
    db.prepare(
      "UPDATE counter_sessions SET expected_closing_cash = ?, actual_closing_cash = ?, cash_difference = 0 WHERE id = ?"
    ).run(expected, expected, sid);
  }

  db.prepare(
    `INSERT INTO audit_logs (
      entity_type, entity_id, action, details_json, is_late_entry, reason, created_by, created_at
    ) VALUES ('migration', 'excel-expenses-47', 'historical_expenses_synced', ?, 0, 'Added and updated 47 expenses from Expenses Excel', 'Jeel', ?)`
  ).run(JSON.stringify({ inserted, updated }), new Date().toISOString());

  return { inserted, updated, total: db.prepare("SELECT COUNT(*) as c FROM expenses").get().c };
});

const res = tx();
console.log("Local SQLite update:", res);

// Push counter_sessions, expenses, audit_logs to Supabase
for (const table of ["counter_sessions", "expenses"]) {
  const rows = db.prepare(`SELECT * FROM ${table}`).all();
  if (rows.length > 0) {
    const { error } = await sb.from(table).upsert(rows, { onConflict: "id" });
    if (error) throw error;
    console.log(`Synced ${rows.length} rows to Supabase ${table}`);
  }
}

const { data: supaCount } = await sb.from("expenses").select("id", { count: "exact", head: true });
console.log("Supabase expenses sync complete. Total local expenses:", res.total);
