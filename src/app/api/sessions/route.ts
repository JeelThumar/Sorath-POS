import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getAuthUserFromRequest } from "@/lib/auth";
import {
  computeSessionSummary,
  getActiveSession,
  listSessions,
  openSession,
} from "@/lib/services/sessions";
import { pushTableToSupabase, ensureHydratedFromSupabase } from "@/lib/supabase-sync";

export async function GET(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const status = req.nextUrl.searchParams.get("status") as
      | "open"
      | "closed"
      | null;
    const active = getActiveSession();
    const sessions = listSessions(status ?? undefined, 100);
    const activeSummary = active ? computeSessionSummary(active.id) : null;
    return NextResponse.json({ activeSession: active, activeSummary, sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureHydratedFromSupabase();
    const body = await req.json();
    const user = getAuthUserFromRequest(req);
    const session = openSession({
      openingCash: Number(body.openingCash ?? 0),
      businessDate: body.businessDate,
      openingNotes: body.openingNotes,
      createdBy: user?.name || "Jeel",
    });
    const summary = computeSessionSummary(session.id);
    void Promise.all([
      pushTableToSupabase("counter_sessions"),
      pushTableToSupabase("audit_logs"),
    ]);
    return NextResponse.json({ session, summary }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
