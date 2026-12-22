import { NextResponse, type NextRequest } from "next/server";

// Lightweight gate: anyone without a session cookie is sent to /login.
// The real checks (valid session, approved account, role) run on the server
// in every page and action.
const PUBLIC_PATHS = ["/login", "/api/login", "/api/callback", "/api/logout", "/checkin", "/apply"];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPublic || request.cookies.get("sid")?.value) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (pathname !== "/") url.searchParams.set("returnTo", `${pathname}${search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|instawork-logo.svg).*)"],
};
