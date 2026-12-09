import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getAuthUserFromRequest } from "@/lib/auth";
import { createExpense, listExpenses } from "@/lib/services/expenses";
import { pushTableToSupabase, ensureHydratedFromSupabase } from "@/lib/supabase-sync";
import type { PaymentMethod } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const sp = req.nextUrl.searchParams;
    const expenses = listExpenses({
      category: sp.get("category") || undefined,
      paymentMethod: (sp.get("paymentMethod") as PaymentMethod) || undefined,
      businessDate: sp.get("businessDate") || undefined,
      sessionId: sp.get("sessionId") || undefined,
      createdBy: sp.get("createdBy") || undefined,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
      limit: Number(sp.get("limit") || 200),
    });
    return NextResponse.json({ expenses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = getAuthUserFromRequest(req);
    const expense = createExpense({
      title: body.title,
      amount: Number(body.amount),
      category: body.category,
      paymentMethod: body.paymentMethod,
      description: body.description,
      receiptAttachment: body.receiptAttachment,
      historicalSessionId: body.historicalSessionId,
      lateEntryReason: body.lateEntryReason,
      createdBy: user?.name || "Jeel",
    });
    void Promise.all([
      pushTableToSupabase("expenses"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
