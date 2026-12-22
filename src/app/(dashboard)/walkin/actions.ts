"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";

export async function addWalkIn(formData: FormData) {
  await requireRole(["admin", "hr"], "Only admin or HR can manage the walk-in queue.");

  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const phone = (formData.get("phone") as string) || null;
  const position_applied = formData.get("position_applied") as string;
  const source = (formData.get("source") as string) || "Walk-in";

  if (!name || !email || !position_applied) {
    throw new Error("Name, email, and position applied for are required.");
  }

  try {
    await query(
      "INSERT INTO walkin_candidates (name, email, phone, position_applied, source) VALUES ($1, $2, $3, $4, $5)",
      [name, email, phone, position_applied, source]
    );
  } catch (error) {
    throw new Error(`Failed to add candidate to queue: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  revalidatePath("/walkin");
}

export async function advanceQueue(id: string, status: "in_progress" | "done") {
  await requireRole(["admin", "hr"], "Only admin or HR can manage the walk-in queue.");
  if (status !== "in_progress" && status !== "done") throw new Error("Invalid status.");
  try {
    await query("UPDATE walkin_candidates SET queue_status = $1 WHERE id = $2", [status, id]);
  } catch (error) {
    throw new Error(`Failed to update status: ${error instanceof Error ? error.message : "unknown error"}`);
  }
  revalidatePath("/walkin");
}
