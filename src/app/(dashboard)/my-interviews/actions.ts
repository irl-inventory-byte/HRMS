"use server";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";

export async function updateAssignedInterview(formData: FormData) {
  const { email, user } = await getCurrentUserAndRole();
  if (!email) throw new Error("You must be signed in.");

  const id = formData.get("id") as string;
  const interview_date = formData.get("interview_date") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;

  const row = await queryOne<{ id: string; manager_email: string | null }>(
    "SELECT id, manager_email FROM interview_entries WHERE id::text = $1",
    [id]
  );

  if (!row) throw new Error("Could not find that interview.");
  if ((row.manager_email ?? "").toLowerCase() !== email.toLowerCase()) {
    throw new Error("This interview isn't assigned to you.");
  }

  const me = await queryOne<{ full_name: string | null }>(
    "SELECT full_name FROM allowed_users WHERE lower(email) = lower($1)",
    [email]
  );

  await query(
    `UPDATE interview_entries
        SET interview_date = $1, outcome = $2, feedback = $3, interviewer_name = $4, interviewer_id = $5
      WHERE id = $6`,
    [interview_date || null, outcome, feedback, me?.full_name ?? email, user?.id ?? null, row.id]
  );

  revalidatePath("/my-interviews");
  revalidatePath("/interviews");
  revalidatePath("/daily-interview");
}