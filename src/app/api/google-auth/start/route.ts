import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { getGoogleOAuthUrl } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const { email } = await getCurrentUserAndRole();
  if (!email) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  const next = req.nextUrl.searchParams.get("next") || "/";
  const state = Buffer.from(JSON.stringify({ next })).toString("base64url");
  return NextResponse.redirect(getGoogleOAuthUrl(state));
}