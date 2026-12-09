import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { cancelOrder } from "@/lib/services/orders";
import { ensureHydratedFromSupabase, pushTableToSupabase } from "@/lib/supabase-sync";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureHydratedFromSupabase();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const order = cancelOrder(id, body.reason || "Cancelled by owner");
    void Promise.all([
      pushTableToSupabase("orders"),
      pushTableToSupabase("products"),
      pushTableToSupabase("inventory_movements"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
