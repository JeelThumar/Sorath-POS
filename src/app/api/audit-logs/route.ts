import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { listAuditLogs } from "@/lib/services/settings";

export async function GET(req: NextRequest) {
  try {
    const limit = Number(req.nextUrl.searchParams.get("limit") || 100);
    const logs = listAuditLogs(limit);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
