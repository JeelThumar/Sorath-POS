import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { cancelOrder } from "@/lib/services/orders";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const order = cancelOrder(id, body.reason || "Cancelled by owner");
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
