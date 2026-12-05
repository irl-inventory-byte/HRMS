"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const VIEW_AS_COOKIE = "hrms_view_as_role";
const VIEWABLE_ROLES = ["hr", "manager", "interviewer", "employee", "candidate"];

async function requireRealAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    throw new Error("Only your real admin account can switch views.");
  }
}

export async function setViewAsRole(
  formData: FormData
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requireRealAdmin();
    const role = formData.get("role") as string;
    if (!VIEWABLE_ROLES.includes(role)) {
      return { ok: false, error: "Not a valid role to view as." };
    }

    cookies().set(VIEW_AS_COOKIE, role, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not switch view." };
  }
}

export async function clearViewAsRole(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    cookies().set(VIEW_AS_COOKIE, "", { path: "/", maxAge: 0 });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not reset view." };
  }
}