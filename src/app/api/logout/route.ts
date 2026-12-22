import { NextRequest, NextResponse } from "next/server";
import { deleteSession, getOrigin, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await deleteSession(req.cookies.get(SESSION_COOKIE)?.value);
  const res = NextResponse.redirect(`${getOrigin(req.headers)}/login`);
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  res.cookies.set("hrms_view_as_role", "", { path: "/", maxAge: 0 });
  return res;
}
