import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { listInventoryMovements } from "@/lib/services/inventory";

export async function GET(req: NextRequest) {
  try {
    const productId = req.nextUrl.searchParams.get("productId");
    const limit = Number(req.nextUrl.searchParams.get("limit") || 100);
    const movements = listInventoryMovements(
      productId ? Number(productId) : undefined,
      limit
    );
    return NextResponse.json({ movements });
  } catch (err) {
    return handleApiError(err);
  }
}
