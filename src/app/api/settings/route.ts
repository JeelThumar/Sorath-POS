import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getSettings, updateSettings, verifyPin } from "@/lib/services/settings";

export async function GET() {
  try {
    const settings = getSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const settings = updateSettings(body);
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const valid = verifyPin(String(body.pin || ""));
    return NextResponse.json({ valid });
  } catch (err) {
    return handleApiError(err);
  }
}
