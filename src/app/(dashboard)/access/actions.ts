"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";

const ROLES = ["admin", "hr", "manager", "interviewer", "employee", "candidate"];

async function requireAdmin() {
  await requireRole(["admin"], "Only admins can change access.");
}

export async function updateProfileRole(formData: FormData) {
  await requireAdmin();
  const id = formData.get("id") as string;
  const role = formData.get("role") as string;
  if (!ROLES.includes(role)) throw new Error("Not a valid role.");

  await query("UPDATE profiles SET role = $1 WHERE id = $2", [role, id]);

  revalidatePath("/access");
}

export async function addAllowedUser(formData: FormData) {
  await requireAdmin();
  const full_name = formData.get("full_name") as string;
  const email = (formData.get("email") as string).trim().toLowerCase();
  const role = formData.get("role") as string;
  if (!ROLES.includes(role)) throw new Error("Not a valid role.");

  await query(
    `INSERT INTO allowed_users (full_name, email, role) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, role = EXCLUDED.role`,
    [full_name, email, role]
  );

  revalidatePath("/access");
}

export async function removeAllowedUser(formData: FormData) {
  await requireAdmin();
  const email = formData.get("email") as string;
  await query("DELETE FROM allowed_users WHERE email = $1", [email]);
  revalidatePath("/access");
}
