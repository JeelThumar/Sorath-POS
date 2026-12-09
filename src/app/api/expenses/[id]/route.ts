import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { deleteExpense, updateExpense } from "@/lib/services/expenses";
import {
  deleteExpenseFromSupabase,
  ensureHydratedFromSupabase,
  pushTableToSupabase,
} from "@/lib/supabase-sync";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureHydratedFromSupabase();
    const { id } = await context.params;
    const body = await req.json();
    const expense = updateExpense(id, body);
    void Promise.all([
      pushTableToSupabase("expenses"),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ expense });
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
    const result = deleteExpense(id, body.reason || "Deleted by owner");
    void Promise.all([
      deleteExpenseFromSupabase(id),
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
