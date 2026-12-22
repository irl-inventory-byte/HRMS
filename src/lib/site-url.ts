import "server-only";
import { headers } from "next/headers";

/**
 * Absolute base URL for links in emails. Uses APP_BASE_URL when set,
 * otherwise the host the current request came in on.
 */
export async function getSiteUrl(): Promise<string> {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL.replace(/\/$/, "");
  const h = await headers();
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host");
  if (host) return `${proto}://${host}`;
  const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
  return domain ? `https://${domain}` : "";
}
