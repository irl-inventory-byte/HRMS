"use server";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";

async function requireAdminOrHr() {
  await requireRole(["admin", "hr"], "Only admin or HR can manage the people registry.");
}

export async function addPerson(formData: FormData) {
  await requireAdminOrHr();
  const full_name = formData.get("full_name") as string;
  const role = formData.get("role") as string;
  const city = formData.get("city") as string;
  const email = (formData.get("email") as string).trim().toLowerCase();
  const mobile = (formData.get("mobile") as string) || null;

  try {
    await query("INSERT INTO people (full_name, role, city, email, mobile) VALUES ($1, $2, $3, $4, $5)", [
      full_name,
      role,
      city,
      email,
      mobile,
    ]);
  } catch (error) {
    throw new Error(`Failed to add person: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  revalidatePath("/people");
}

export async function deactivatePerson(formData: FormData) {
  await requireAdminOrHr();
  const id = formData.get("id") as string;
  try {
    await query("UPDATE people SET status = 'inactive' WHERE id = $1", [id]);
  } catch (error) {
    throw new Error(`Failed to deactivate person: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  revalidatePath("/people");
}