import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { deleteOrder, getOrderById } from "@/lib/services/orders";
import {
  deleteOrderFromSupabase,
  ensureHydratedFromSupabase,
  pushTableToSupabase,
} from "@/lib/supabase-sync";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureHydratedFromSupabase();
    const { id } = await context.params;
    const order = getOrderById(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureHydratedFromSupabase();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const result = deleteOrder(id, body.reason || "Deleted by owner");
    void Promise.all([
      deleteOrderFromSupabase(id),
      pushTableToSupabase("products"),
      pushTableToSupabase("inventory_movements"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
