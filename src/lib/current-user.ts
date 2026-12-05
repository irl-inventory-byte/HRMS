import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const VIEW_AS_COOKIE = "hrms_view_as_role";
const VIEWABLE_ROLES = ["hr", "manager", "interviewer", "employee", "candidate"];

export async function getCurrentUserAndRole() {
  const supabase = createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { user: null, email: null, role: null, realRole: null, isViewingAs: false };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to fetch role for user", user.id, profileError.message);
  }

  const realRole = profile?.role ?? null;

  // Admins can temporarily "view as" another role for navigation/UI purposes
  // only. This never changes the database, and Supabase RLS still enforces
  // the real admin role underneath — it's purely a UI simulation, safe to
  // flip on/off any time via the cookie below.
  let effectiveRole = realRole;
  let isViewingAs = false;
  if (realRole === "admin") {
    const viewAs = cookies().get(VIEW_AS_COOKIE)?.value ?? "";
    if (viewAs && VIEWABLE_ROLES.includes(viewAs)) {
      effectiveRole = viewAs;
      isViewingAs = true;
    }
  }

  return {
    user,
    email: user.email ?? null,
    role: effectiveRole,
    realRole,
    isViewingAs,
  };
}

export async function getCurrentUserDisplayName() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return null;

  const { data: allowedUser } = await supabase
    .from("allowed_users")
    .select("full_name")
    .eq("email", user.email)
    .maybeSingle();

  return allowedUser?.full_name || user.email;
}