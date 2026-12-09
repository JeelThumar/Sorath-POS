import crypto from "node:crypto";
import type { NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "sorath_auth_session";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export const OWNER_USERS = [
  {
    id: "user-jeel",
    name: "Jeel",
    email: "jeelthumar26@gmail.com",
    passwordHash: crypto.createHash("sha256").update("Jeel@2612").digest("hex"),
  },
  {
    id: "user-meet",
    name: "Meet",
    email: "meetgajjar9976@gmail.com",
    passwordHash: crypto.createHash("sha256").update("Meet@1678").digest("hex"),
  },
];

export function signAuthToken(payload: string): string {
  const secret =
    process.env.SORATH_AUTH_SECRET || "sorath-khajur-doodh-secret-2026";
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAuthToken(token: string | undefined): AuthUser | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx === -1) return null;
  const payload = token.slice(0, idx);
  if (signAuthToken(payload) !== token) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function getAuthUserFromRequest(req: NextRequest): AuthUser | null {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  return verifyAuthToken(token);
}
