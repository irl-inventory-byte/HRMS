import { NextRequest, NextResponse } from "next/server";
import * as oidc from "openid-client";
import { cookieOptions, getOidcConfig, getOrigin, getSafeReturnTo, OIDC_COOKIE_TTL_S } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req.headers)}/api/callback`;
  const returnTo = getSafeReturnTo(req.nextUrl.searchParams.get("returnTo"));

  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);

  const redirectTo = oidc.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl,
    scope: "openid email profile offline_access",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "login consent",
    state,
    nonce,
  });

  const res = NextResponse.redirect(redirectTo.href);
  const opts = cookieOptions(OIDC_COOKIE_TTL_S);
  res.cookies.set("code_verifier", codeVerifier, opts);
  res.cookies.set("nonce", nonce, opts);
  res.cookies.set("state", state, opts);
  res.cookies.set("return_to", returnTo, opts);
  return res;
}
