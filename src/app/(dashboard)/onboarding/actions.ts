"use server";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";
import { CHECKLIST_ITEMS } from "./checklistItems";

async function requireAdminOrHr() {
  await requireRole(["admin", "hr"], "Only admin or HR can manage onboarding.");
}

export async function addOnboardingEntry(formData: FormData) {
  await requireAdminOrHr();

  const name = formData.get("name") as string;
  const position = formData.get("position") as string;
  const start_date = formData.get("start_date") as string;

  await query("INSERT INTO onboarding_entries (name, position, start_date) VALUES ($1, $2, $3)", [name, position, start_date]);

  revalidatePath("/onboarding");
}

export async function updateOnboardingEntry(formData: FormData) {
  await requireAdminOrHr();

  const id = formData.get("id") as string;
  const name = formData.get("name") as string;
  const position = formData.get("position") as string;
  const start_date = formData.get("start_date") as string;

  const checklistUpdate: Record<string, boolean> = {};
  for (const item of CHECKLIST_ITEMS) {
    checklistUpdate[item.key] = formData.get(item.key) === "on";
  }

  // Column names come from the fixed CHECKLIST_ITEMS list, never from user input.
  const keys = Object.keys(checklistUpdate);
  const setChecklist = keys.map((k, i) => `"${k}" = $${i + 4}`).join(", ");
  await query(
    `UPDATE onboarding_entries SET name = $1, position = $2, start_date = $3${keys.length ? `, ${setChecklist}` : ""}
      WHERE id = $${keys.length + 4}`,
    [name, position, start_date, ...keys.map((k) => checklistUpdate[k]), id]
  );

  revalidatePath("/onboarding");
}