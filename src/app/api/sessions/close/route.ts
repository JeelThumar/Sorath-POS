import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { closeSession } from "@/lib/services/sessions";
import { ensureHydratedFromSupabase, pushTableToSupabase } from "@/lib/supabase-sync";

export async function POST(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const body = await req.json();
    const summary = closeSession({
      sessionId: body.sessionId,
      actualClosingCash: Number(body.actualClosingCash),
      closingNotes: body.closingNotes,
    });
    await Promise.all([
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
