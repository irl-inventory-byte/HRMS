import "server-only";
import crypto from "crypto";
import * as oidc from "openid-client";
import { query, queryOne } from "@/lib/db";

export const ISSUER_URL = process.env.ISSUER_URL ?? "https://replit.com/oidc";
export const SESSION_COOKIE = "sid";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const OIDC_COOKIE_TTL_S = 10 * 60;

export type SessionData = {
  user: {
    id: string; // sign-in provider user id
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
};

let oidcConfig: oidc.Configuration | null = null;

export async function getOidcConfig(): Promise<oidc.Configuration> {
  if (!oidcConfig) {
    if (!process.env.REPL_ID) throw new Error("REPL_ID is not set.");
    oidcConfig = await oidc.discovery(new URL(ISSUER_URL), process.env.REPL_ID);
  }
  return oidcConfig;
}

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
  | { ok: true; profileId: string; role: string }
  | { ok: false; reason: "not_approved" | "unverified" | "no_email" };

/**
 * Staff access rules (enforced on every sign-in):
 *  1. An existing profile with this email keeps its role.
 *  2. Otherwise, an email on the approved list (allowed_users) gets a new
 *     profile with the role set there.
 *  3. Anyone else is turned away.
 */
export async function resolveLogin(claims: Record<string, unknown>): Promise<LoginDecision> {
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (!email) return { ok: false, reason: "no_email" };
  if (claims.email_verified !== true) return { ok: false, reason: "unverified" };

  const userId = String(claims.sub);

  const existing = await queryOne<{ id: string; role: string; replit_user_id: string | null }>(
    `SELECT id, role, replit_user_id FROM profiles WHERE lower(email) = $1`,
    [email]
  );
  if (existing) {
    if (existing.replit_user_id !== userId) {
      await query(`UPDATE profiles SET replit_user_id = NULL WHERE replit_user_id = $1 AND id <> $2`, [userId, existing.id]);
      await query(`UPDATE profiles SET replit_user_id = $1 WHERE id = $2`, [userId, existing.id]);
    }
    return { ok: true, profileId: existing.id, role: existing.role };
  }

  const allowed = await queryOne<{ role: string }>(
    `SELECT role FROM allowed_users WHERE lower(email) = $1`,
    [email]
  );
  if (!allowed) return { ok: false, reason: "not_approved" };

  await query(`UPDATE profiles SET replit_user_id = NULL WHERE replit_user_id = $1`, [userId]);
  const created = await queryOne<{ id: string; role: string }>(
    `INSERT INTO profiles (email, role, replit_user_id) VALUES ($1, $2, $3) RETURNING id, role`,
    [email, allowed.role, userId]
  );
  return { ok: true, profileId: created!.id, role: created!.role };
}
