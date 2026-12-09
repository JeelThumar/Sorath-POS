import { NextResponse } from "next/server";
import {
  getSupabaseConfig,
  pullFromSupabase,
  pushAllToSupabase,
} from "@/lib/supabase-sync";

export async function GET() {
  const cfg = getSupabaseConfig();
  return NextResponse.json({
    configured: cfg.configured,
    url: cfg.configured ? cfg.url : null,
  });
}

export async function POST() {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
      },
      { status: 400 }
    );
  }

  const pushRes = await pushAllToSupabase();
  if (pushRes.error) {
    return NextResponse.json({ error: pushRes.error }, { status: 500 });
  }
  const pullRes = await pullFromSupabase();
  if (pullRes.error) {
    return NextResponse.json({ error: pullRes.error }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    pushed: pushRes.pushed,
    pulled: pullRes.pulled,
  });
}
