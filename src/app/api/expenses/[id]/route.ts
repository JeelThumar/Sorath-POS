import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { updateExpense } from "@/lib/services/expenses";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const expense = updateExpense(id, body);
    return NextResponse.json({ expense });
  } catch (err) {
    return handleApiError(err);
  }
}
