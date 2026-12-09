import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { closeSession } from "@/lib/services/sessions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const summary = closeSession({
      sessionId: body.sessionId,
      actualClosingCash: Number(body.actualClosingCash),
      closingNotes: body.closingNotes,
    });
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
