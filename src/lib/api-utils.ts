import { NextResponse } from "next/server";
import { BusinessError } from "./services/sessions";

export function handleApiError(err: unknown) {
  if (err instanceof BusinessError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  console.error("API Error:", err);
  return NextResponse.json(
    {
      error: err instanceof Error ? err.message : "Internal server error",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
