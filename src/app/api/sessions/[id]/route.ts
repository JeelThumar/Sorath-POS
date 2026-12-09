import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import {
  computeSessionSummary,
  listCashAdjustments,
} from "@/lib/services/sessions";
import { listOrders } from "@/lib/services/orders";
import { listExpenses } from "@/lib/services/expenses";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const summary = computeSessionSummary(id);
    const orders = listOrders({ sessionId: id, limit: 500 });
    const expenses = listExpenses({ sessionId: id, limit: 500 });
    const cashAdjustments = listCashAdjustments(id);
    return NextResponse.json({ summary, orders, expenses, cashAdjustments });
  } catch (err) {
    return handleApiError(err);
  }
}
