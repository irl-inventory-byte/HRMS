import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE } from "@/lib/auth";
import { queryOne } from "@/lib/db";

const VIEW_AS_COOKIE = "hrms_view_as_role";
const VIEWABLE_ROLES = ["hr", "manager", "interviewer", "employee", "candidate"];

export type CurrentUser = {
  /** profiles.id — the same id Supabase used, so existing references keep working. */
  user: { id: string; email: string } | null;
  email: string | null;
  role: string | null;
  realRole: string | null;
  isViewingAs: boolean;
};

const EMPTY: CurrentUser = { user: null, email: null, role: null, realRole: null, isViewingAs: false };

/**
 * Loads the signed-in user's profile and role from the database on every
 * request, so role changes made in Access Control apply immediately.
 */
export const getCurrentUserAndRole = cache(async (): Promise<CurrentUser> => {
  const cookieStore = await cookies();
  const session = await getSession(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session?.user?.email) return EMPTY;

  const profile = await queryOne<{ id: string; email: string; role: string }>(
    `SELECT id, email, role FROM profiles WHERE lower(email) = lower($1)`,
    [session.user.email]
  );
  if (!profile) return EMPTY;

  const realRole = profile.role ?? null;

  // Admins can temporarily "view as" another role. Server checks use the
  // effective role, so viewing as a lower role also limits what can be done.
  let effectiveRole = realRole;
  let isViewingAs = false;
  if (realRole === "admin") {
    const viewAs = cookieStore.get(VIEW_AS_COOKIE)?.value ?? "";
    if (viewAs && VIEWABLE_ROLES.includes(viewAs)) {
      effectiveRole = viewAs;
      isViewingAs = true;
    }
  }

  return {
    user: { id: profile.id, email: profile.email },
    email: profile.email,
    role: effectiveRole,
    realRole,
    isViewingAs,
  };
});

export async function getCurrentUserDisplayName() {
  const { email } = await getCurrentUserAndRole();
  if (!email) return null;
  const allowedUser = await queryOne<{ full_name: string | null }>(
    `SELECT full_name FROM allowed_users WHERE lower(email) = lower($1)`,
    [email]
  );
  return allowedUser?.full_name || email;
}

/** For pages: signed-in staff only. Candidates are sent to the application page. */
export async function requireStaffPage(allowedRoles?: string[]) {
  const current = await getCurrentUserAndRole();
  if (!current.user) redirect("/login");
  if (current.role === "candidate") redirect("/apply");
  if (allowedRoles && !allowedRoles.includes(current.role ?? "")) {
    redirect("/");
  }
  return current as CurrentUser & { user: { id: string; email: string }; email: string };
}

/** For server actions: throws instead of redirecting. */
export async function requireRole(allowedRoles: string[] | null, message?: string) {
  const current = await getCurrentUserAndRole();
  if (!current.user) throw new Error("You must be signed in.");
  if (allowedRoles && !allowedRoles.includes(current.role ?? "")) {
    throw new Error(message ?? `You don't have permission to do this. (Your role: ${current.role ?? "none"})`);
  }
  return current as CurrentUser & { user: { id: string; email: string }; email: string };
}

export const STAFF_ROLES = ["admin", "hr", "manager", "interviewer", "employee"];
