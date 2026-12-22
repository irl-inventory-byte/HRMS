import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { exchangeCodeForTokens } from "@/lib/google-calendar";

function safeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  let next = "/";
  if (state) {
    try {
      next = JSON.parse(Buffer.from(state, "base64url").toString("utf8")).next || "/";
    } catch {
      next = "/";
    }
  }

  if (!code) {
    return new NextResponse("Google did not return an authorization code.", { status: 400 });
  }

  const { email } = await getCurrentUserAndRole();
  if (!email) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refresh_token) {
      return new NextResponse(
        "Google did not return a refresh token. This usually happens if you've connected before — go to https://myaccount.google.com/permissions, remove access for this app, and try connecting again.",
        { status: 400 }
      );
    }

    await query(
      `INSERT INTO google_oauth_tokens (manager_email, refresh_token, access_token, access_token_expires_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (manager_email) DO UPDATE
         SET refresh_token = EXCLUDED.refresh_token,
             access_token = EXCLUDED.access_token,
             access_token_expires_at = EXCLUDED.access_token_expires_at`,
      [email, tokens.refresh_token, tokens.access_token, new Date(Date.now() + tokens.expires_in * 1000).toISOString()]
    );

    return NextResponse.redirect(new URL(safeNext(next), req.nextUrl.origin));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to connect Google Calendar.";
    return new NextResponse(`Could not connect Google Calendar: ${msg}`, { status: 500 });
  }
}