import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, createSession, getOrigin, getSafeReturnTo, resolveLogin, SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Old links to /api/login just go to the sign-in page.
export async function GET(req: NextRequest) {
  const url = new URL("/login", getOrigin(req.headers));
  const returnTo = req.nextUrl.searchParams.get("returnTo");
  if (returnTo) url.searchParams.set("returnTo", getSafeReturnTo(returnTo));
  return NextResponse.redirect(url, 303);
}

export async function POST(req: NextRequest) {
  const origin = getOrigin(req.headers);
  const form = await req.formData();
  const email = form.get("email");
  const returnTo = getSafeReturnTo(form.get("returnTo"));

  const decision = await resolveLogin(email);
  if (!decision.ok) {
    const url = new URL("/login", origin);
    url.searchParams.set("error", decision.reason);
    if (returnTo !== "/") url.searchParams.set("returnTo", returnTo);
    return NextResponse.redirect(url, 303);
  }

  const sid = await createSession({ user: { id: decision.profileId, email: decision.email } });
  const res = NextResponse.redirect(new URL(returnTo, origin), 303);
  res.cookies.set(SESSION_COOKIE, sid, cookieOptions(Math.floor(SESSION_TTL_MS / 1000)));
  return res;
}
