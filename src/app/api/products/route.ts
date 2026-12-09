import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { createProduct, listProducts } from "@/lib/services/inventory";
import { ensureHydratedFromSupabase } from "@/lib/supabase-sync";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const includeArchived =
      req.nextUrl.searchParams.get("includeArchived") === "true";
    const products = listProducts(includeArchived);
    return NextResponse.json({ products });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const product = createProduct({
      name: body.name,
      categoryId: body.categoryId ? Number(body.categoryId) : null,
      sellingPrice: Number(body.sellingPrice),
      imageUrl: body.imageUrl,
      initialStock: Number(body.initialStock ?? 0),
      lowStockThreshold: Number(body.lowStockThreshold ?? 5),
      isActive: body.isActive !== false,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
