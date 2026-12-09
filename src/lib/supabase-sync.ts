import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getDb } from "./db";

let cachedClient: SupabaseClient | null = null;
let lastHydratedAt = 0;

export async function ensureHydratedFromSupabase(force = false): Promise<void> {
  const { configured } = getSupabaseConfig();
  if (!configured) return;
  const now = Date.now();
  // Re-sync from Supabase if never hydrated in this lambda or > 15s stale
  if (!force && now - lastHydratedAt < 15000) return;
  lastHydratedAt = now;
  await pullFromSupabase();
}

export function getSupabaseConfig() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    "";
  return { url, key, configured: Boolean(url && key) };
}

export function getSupabaseServerClient(): SupabaseClient | null {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false },
    });
  }
  return cachedClient;
}

const SYNC_TABLES = [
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

export async function pushTableToSupabase(
  table: (typeof SYNC_TABLES)[number]
): Promise<void> {
  const client = getSupabaseServerClient();
  if (!client) return;
  try {
    const db = getDb();
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<
      string,
      unknown
    >[];
    if (rows.length === 0) return;
    await client.from(table).upsert(rows, { onConflict: "id" });
  } catch (err) {
    console.warn(`Supabase push warning (${table}):`, err);
  }
}

export async function pushAllToSupabase(): Promise<{
  pushed: number;
  error?: string;
}> {
  const client = getSupabaseServerClient();
  if (!client) return { pushed: 0, error: "Supabase not configured" };

  let pushed = 0;
  try {
    const db = getDb();
    for (const table of SYNC_TABLES) {
      const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<
        string,
        unknown
      >[];
      if (rows.length === 0) continue;
      const { error } = await client
        .from(table)
        .upsert(rows, { onConflict: "id" });
      if (error) {
        return { pushed, error: `${table}: ${error.message}` };
      }
      pushed += rows.length;
    }
    return { pushed };
  } catch (err) {
    return {
      pushed,
      error: err instanceof Error ? err.message : "Sync failed",
    };
  }
}

export async function pullFromSupabase(): Promise<{
  pulled: number;
  error?: string;
}> {
  const client = getSupabaseServerClient();
  if (!client) return { pulled: 0, error: "Supabase not configured" };

  let pulled = 0;
  try {
    const db = getDb();
    const remoteData: Record<string, Record<string, unknown>[]> = {};

    for (const table of SYNC_TABLES) {
      const { data, error } = await client.from(table).select("*");
      if (error) {
        return { pulled, error: `${table}: ${error.message}` };
      }
      remoteData[table] = (data ?? []) as Record<string, unknown>[];
    }

    const tx = db.transaction(() => {
      db.pragma("foreign_keys = OFF");
      for (const table of SYNC_TABLES) {
        const rows = remoteData[table];
        if (!rows || rows.length === 0) continue;
        const cols = Object.keys(rows[0]);
        const placeholders = cols.map(() => "?").join(",");
        const stmt = db.prepare(
          `INSERT OR REPLACE INTO ${table} (${cols.join(",")}) VALUES (${placeholders})`
        );
        for (const row of rows) {
          stmt.run(...cols.map((c) => row[c] ?? null));
          pulled++;
        }
      }
      db.pragma("foreign_keys = ON");
    });

    tx();
    return { pulled };
  } catch (err) {
    return {
      pulled,
      error: err instanceof Error ? err.message : "Pull failed",
    };
  }
}

export async function deleteOrderFromSupabase(orderId: string): Promise<void> {
  const client = getSupabaseServerClient();
  if (!client) return;
  try {
    await client.from("orders").delete().eq("id", orderId);
  } catch (err) {
    console.warn("Supabase delete order warning:", err);
  }
}

export async function deleteExpenseFromSupabase(expenseId: string): Promise<void> {
  const client = getSupabaseServerClient();
  if (!client) return;
  try {
    await client.from("expenses").delete().eq("id", expenseId);
  } catch (err) {
    console.warn("Supabase delete expense warning:", err);
  }
}
