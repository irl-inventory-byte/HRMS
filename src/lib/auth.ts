import "server-only";
import crypto from "crypto";
import { query, queryOne } from "@/lib/db";

export const SESSION_COOKIE = "sid";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionData = {
  user: {
    id: string; // profiles.id
    email: string;
  };
};

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function getSafeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}

export function getOrigin(headers: Headers): string {
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const host = headers.get("x-forwarded-host")?.split(",")[0]?.trim() || headers.get("host") || "localhost";
  return `${proto}://${host}`;
}

export async function createSession(data: SessionData): Promise<string> {
  const sid = crypto.randomBytes(32).toString("hex");
  await query(`INSERT INTO sessions (sid, sess, expire) VALUES ($1, $2, $3)`, [
    sid,
    JSON.stringify(data),
    new Date(Date.now() + SESSION_TTL_MS),
  ]);
  return sid;
}

export async function getSession(sid: string | undefined): Promise<SessionData | null> {
  if (!sid) return null;
  const row = await queryOne<{ sess: SessionData; expire: string }>(
    `SELECT sess, expire FROM sessions WHERE sid = $1`,
    [sid]
  );
  if (!row) return null;
  if (new Date(row.expire).getTime() < Date.now()) {
    await deleteSession(sid);
    return null;
  }
  return row.sess;
}

export async function deleteSession(sid: string | undefined): Promise<void> {
  if (!sid) return;
  await query(`DELETE FROM sessions WHERE sid = $1`, [sid]);
}

export type LoginDecision =
  | { ok: true; profileId: string; email: string; role: string }
  | { ok: false; reason: "not_approved" | "no_email" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Email-only sign-in (chosen by the app owner; there is no password or code).
 *  1. An existing profile with this email keeps its role.
 *  2. Otherwise, an email on the approved list (allowed_users) gets a new
 *     profile with the role set there.
 *  3. Anyone else is turned away.
 */
export async function resolveLogin(rawEmail: unknown): Promise<LoginDecision> {
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return { ok: false, reason: "no_email" };

  const existing = await queryOne<{ id: string; role: string }>(
    `SELECT id, role FROM profiles WHERE lower(email) = $1`,
    [email]
  );
  if (existing) return { ok: true, profileId: existing.id, email, role: existing.role };

  const allowed = await queryOne<{ role: string }>(
    `SELECT role FROM allowed_users WHERE lower(email) = $1`,
    [email]
  );
  if (!allowed) return { ok: false, reason: "not_approved" };

  const created = await queryOne<{ id: string; role: string }>(
    `INSERT INTO profiles (email, role) VALUES ($1, $2) RETURNING id, role`,
    [email, allowed.role]
  );
  return { ok: true, profileId: created!.id, email, role: created!.role };
}
