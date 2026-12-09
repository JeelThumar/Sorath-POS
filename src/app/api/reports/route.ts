import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getReportsData } from "@/lib/services/analytics";
import { ensureHydratedFromSupabase } from "@/lib/supabase-sync";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const sp = req.nextUrl.searchParams;
    const data = getReportsData({
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
