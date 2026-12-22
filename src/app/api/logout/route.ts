import { NextRequest, NextResponse } from "next/server";
import * as oidc from "openid-client";
import { deleteSession, getOidcConfig, getOrigin, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = getOrigin(req.headers);
  await deleteSession(req.cookies.get(SESSION_COOKIE)?.value);

  let target = `${origin}/login`;
  try {
    const config = await getOidcConfig();
    target = oidc.buildEndSessionUrl(config, {
      client_id: process.env.REPL_ID!,
      post_logout_redirect_uri: `${origin}/login`,
    }).href;
  } catch {
    // Fall back to the local login page.
  }

  const res = NextResponse.redirect(target);
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  res.cookies.set("hrms_view_as_role", "", { path: "/", maxAge: 0 });
  return res;
}
