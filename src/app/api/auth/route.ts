import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  AUTH_COOKIE_NAME,
  OWNER_USERS,
  getAuthUserFromRequest,
  signAuthToken,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = getAuthUserFromRequest(req);
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const identifier = String(body.email || body.identifier || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");

  const passHash = crypto.createHash("sha256").update(password).digest("hex");
  const found = OWNER_USERS.find(
    (u) =>
      (u.email.toLowerCase() === identifier ||
        u.name.toLowerCase() === identifier) &&
      u.passwordHash === passHash
  );

  if (!found) {
    return NextResponse.json(
      { error: "Invalid email/username or password." },
      { status: 401 }
    );
  }

  const user = { id: found.id, name: found.name, email: found.email };
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  const token = signAuthToken(payload);

  const res = NextResponse.json({ user });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE_NAME);
  return res;
}
