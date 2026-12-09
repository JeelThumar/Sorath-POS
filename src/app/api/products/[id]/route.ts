import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { updateProduct } from "@/lib/services/inventory";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const product = updateProduct(Number(id), body);
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}
