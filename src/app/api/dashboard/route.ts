import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getDashboardData, type DashboardRange } from "@/lib/services/analytics";
import { ensureHydratedFromSupabase } from "@/lib/supabase-sync";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const sp = req.nextUrl.searchParams;
    const range = (sp.get("range") || "today") as DashboardRange;
    const data = getDashboardData({
      range,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
