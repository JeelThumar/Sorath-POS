import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { adjustInventory } from "@/lib/services/inventory";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const product = adjustInventory({
      productId: Number(body.productId),
      movementType: body.movementType || "adjustment",
      quantityChange: Number(body.quantityChange),
      reason: body.reason,
      historicalSessionId: body.historicalSessionId,
      lateEntryReason: body.lateEntryReason,
    });
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}
