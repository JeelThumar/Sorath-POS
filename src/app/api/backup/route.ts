import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { exportFullBackup, restoreFullBackup } from "@/lib/services/settings";

export async function GET() {
  try {
    const backup = exportFullBackup();
    return NextResponse.json(backup);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = restoreFullBackup(body);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
