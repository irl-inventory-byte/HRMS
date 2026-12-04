import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { exchangeCodeForTokens } from "@/lib/google-calendar";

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
    return NextResponse.redirect(new URL("/login", req.url));
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refresh_token) {
      return new NextResponse(
        "Google did not return a refresh token. This usually happens if you've connected before — go to https://myaccount.google.com/permissions, remove access for this app, and try connecting again.",
        { status: 400 }
      );
    }

    const supabase = createClient();
    const { error } = await supabase.from("google_oauth_tokens").upsert({
      manager_email: email,
      refresh_token: tokens.refresh_token,
      access_token: tokens.access_token,
      access_token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    });
    if (error) throw new Error(error.message);

    return NextResponse.redirect(new URL(next, req.url));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to connect Google Calendar.";
    return new NextResponse(`Could not connect Google Calendar: ${msg}`, { status: 500 });
  }
}