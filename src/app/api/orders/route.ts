import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getAuthUserFromRequest } from "@/lib/auth";
import { createOrder, listOrders } from "@/lib/services/orders";
import { pushTableToSupabase, ensureHydratedFromSupabase } from "@/lib/supabase-sync";
import type { PaymentMethod } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const sp = req.nextUrl.searchParams;
    const orders = listOrders({
      businessDate: sp.get("businessDate") || undefined,
      calendarDate: sp.get("calendarDate") || undefined,
      sessionId: sp.get("sessionId") || undefined,
      paymentMethod: (sp.get("paymentMethod") as PaymentMethod) || undefined,
      status: (sp.get("status") as "completed" | "cancelled") || undefined,
      createdBy: sp.get("createdBy") || undefined,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
      limit: Number(sp.get("limit") || 200),
    });
    return NextResponse.json({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = getAuthUserFromRequest(req);
    const order = createOrder({
      items: body.items,
      discount: body.discount,
      isFreeOrder: Boolean(body.isFreeOrder),
      paymentMethod: body.paymentMethod,
      clientRequestId: body.clientRequestId,
      notes: body.notes,
      historicalSessionId: body.historicalSessionId,
      lateEntryReason: body.lateEntryReason,
      createdBy: user?.name || "Jeel",
    });
    void Promise.all([
      pushTableToSupabase("orders"),
      pushTableToSupabase("order_items"),
      pushTableToSupabase("products"),
      pushTableToSupabase("inventory_movements"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
