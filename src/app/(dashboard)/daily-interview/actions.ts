"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";

export async function updateDailyInterview(formData: FormData) {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr", "interviewer"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or interviewer can update interviews.");
  }

  const id = formData.get("id") as string;
  const interviewer_name = formData.get("interviewer_name") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;

  const supabase = createClient();
  const { error } = await supabase
    .from("interview_entries")
    .update({ interviewer_name, outcome, feedback })
    .eq("id", id);

  if (error) throw new Error(`Failed to update interview: ${error.message}`);
  revalidatePath("/daily-interview");
  revalidatePath("/interviews");
}