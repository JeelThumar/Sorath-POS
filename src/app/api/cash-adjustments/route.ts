import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getAuthUserFromRequest } from "@/lib/auth";
import { addCashAdjustment, listCashAdjustments } from "@/lib/services/sessions";
import { pushTableToSupabase, ensureHydratedFromSupabase } from "@/lib/supabase-sync";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const sessionId = req.nextUrl.searchParams.get("sessionId") || undefined;
    const adjustments = listCashAdjustments(sessionId);
    return NextResponse.json({ adjustments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const body = await req.json();
    const user = getAuthUserFromRequest(req);
    const adjustment = addCashAdjustment({
      adjustmentType: body.adjustmentType,
      amount: Number(body.amount),
      reason: body.reason,
      historicalSessionId: body.historicalSessionId,
      lateEntryReason: body.lateEntryReason,
      createdBy: user?.name || "Jeel",
    });
    void Promise.all([
      pushTableToSupabase("cash_adjustments"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ adjustment }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
