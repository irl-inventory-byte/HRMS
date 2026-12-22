import { NextRequest, NextResponse } from "next/server";
import * as oidc from "openid-client";
import {
  cookieOptions,
  createSession,
  getOidcConfig,
  getOrigin,
  getSafeReturnTo,
  resolveLogin,
  SESSION_COOKIE,
  SESSION_TTL_MS,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

function clearOidcCookies(res: NextResponse) {
  for (const name of ["code_verifier", "nonce", "state", "return_to"]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return res;
}

export async function GET(req: NextRequest) {
  const origin = getOrigin(req.headers);
  const callbackUrl = `${origin}/api/callback`;
  const codeVerifier = req.cookies.get("code_verifier")?.value;
  const nonce = req.cookies.get("nonce")?.value;
  const expectedState = req.cookies.get("state")?.value;
  const returnTo = getSafeReturnTo(req.cookies.get("return_to")?.value);

  if (!codeVerifier || !expectedState) {
    return clearOidcCookies(NextResponse.redirect(`${origin}/api/login?returnTo=${encodeURIComponent(returnTo)}`));
  }

  let claims: Record<string, unknown> | undefined;
  try {
    const config = await getOidcConfig();
    const currentUrl = new URL(`${callbackUrl}${req.nextUrl.search}`);
    const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedNonce: nonce,
      expectedState,
      idTokenExpected: true,
    });
    claims = tokens.claims() as Record<string, unknown> | undefined;
  } catch (err) {
    console.error("Sign-in callback failed:", err instanceof Error ? err.name : "unknown error");
    return clearOidcCookies(NextResponse.redirect(`${origin}/login?error=failed`));
  }

  if (!claims) {
    return clearOidcCookies(NextResponse.redirect(`${origin}/login?error=failed`));
  }

  const decision = await resolveLogin(claims);
  if (!decision.ok) {
    console.warn("Sign-in refused:", decision.reason);
    return clearOidcCookies(NextResponse.redirect(`${origin}/login?error=${decision.reason}`));
  }

  const sid = await createSession({
    user: {
      id: String(claims.sub),
      email: String(claims.email).trim().toLowerCase(),
      firstName: (claims.first_name as string) || null,
      lastName: (claims.last_name as string) || null,
    },
  });

  const res = clearOidcCookies(NextResponse.redirect(`${origin}${decision.role === "candidate" ? "/apply" : returnTo}`));
  res.cookies.set(SESSION_COOKIE, sid, cookieOptions(Math.floor(SESSION_TTL_MS / 1000)));
  return res;
}
