"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";

export async function updateAssignedInterview(formData: FormData) {
  const { email, user } = await getCurrentUserAndRole();
  if (!email) throw new Error("You must be signed in.");

  const id = formData.get("id") as string;
  const interview_date = formData.get("interview_date") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;

  const supabase = createClient();

  const { data: row, error: findErr } = await supabase
    .from("interview_entries")
    .select("id, manager_email")
    .eq("id", id)
    .single();

  if (findErr || !row) throw new Error("Could not find that interview.");
  if ((row.manager_email ?? "").toLowerCase() !== email.toLowerCase()) {
    throw new Error("This interview isn't assigned to you.");
  }

  const { data: me } = await supabase
    .from("allowed_users")
    .select("full_name")
    .ilike("email", email)
    .maybeSingle();

  const { error } = await supabase
    .from("interview_entries")
    .update({
      interview_date,
      outcome,
      feedback,
      interviewer_name: me?.full_name ?? email,
      interviewer_id: user?.id ?? null,
    })
    .eq("id", id);

  if (error) throw new Error(`Failed to save: ${error.message}`);

  revalidatePath("/my-interviews");
  revalidatePath("/interviews");
  revalidatePath("/daily-interview");
}