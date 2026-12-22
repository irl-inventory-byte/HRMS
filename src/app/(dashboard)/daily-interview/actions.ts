"use server";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";
import { assertCanUpdateInterview } from "@/lib/interview-access";

export async function updateDailyInterview(formData: FormData) {
  const current = await requireRole(["admin", "hr", "interviewer"], "Only admin, HR, or interviewer can update interviews.");

  const id = formData.get("id") as string;
  const interviewer_name = formData.get("interviewer_name") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;

  await assertCanUpdateInterview(current, id);

  await query(
    "UPDATE interview_entries SET interviewer_name = $1, outcome = $2, feedback = $3 WHERE id = $4",
    [interviewer_name, outcome, feedback, id]
  );

  revalidatePath("/daily-interview");
  revalidatePath("/interviews");
}
