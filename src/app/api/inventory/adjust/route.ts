import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { adjustInventory } from "@/lib/services/inventory";
import { ensureHydratedFromSupabase, pushTableToSupabase } from "@/lib/supabase-sync";

export async function POST(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const body = await req.json();
    const product = adjustInventory({
      productId: Number(body.productId),
      movementType: body.movementType || "adjustment",
      quantityChange: Number(body.quantityChange),
      reason: body.reason,
      historicalSessionId: body.historicalSessionId,
      lateEntryReason: body.lateEntryReason,
    });
    void Promise.all([
      pushTableToSupabase("products"),
      pushTableToSupabase("inventory_movements"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}
