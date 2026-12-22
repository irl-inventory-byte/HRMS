import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { getGoogleOAuthUrl } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const { email } = await getCurrentUserAndRole();
  if (!email) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI) {
    return new NextResponse("Google Calendar isn't set up for this app yet. Ask an admin to add the Google Calendar settings.", { status: 503 });
  }
  const next = req.nextUrl.searchParams.get("next") || "/";
  const state = Buffer.from(JSON.stringify({ next })).toString("base64url");
  return NextResponse.redirect(getGoogleOAuthUrl(state));
}