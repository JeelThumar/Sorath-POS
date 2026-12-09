import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { recordRefund } from "@/lib/services/orders";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const order = recordRefund(id, {
      amount: Number(body.amount),
      method: body.method,
      reason: body.reason,
    });
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
