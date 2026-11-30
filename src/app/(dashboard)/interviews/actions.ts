"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";

export async function recordInterview(formData: FormData) {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr", "interviewer"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or interviewer can log interviews.");
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const rawId = formData.get("application_id") as string;
  let application_id: string | null = null;
  let candidate_email: string | null = null;
  let candidate_name: string | null = null;
  let history_position: string | null = null;

  if (rawId.startsWith("walkin:")) {
    const walkinId = rawId.replace("walkin:", "");
    const { data: w, error: wErr } = await supabase
      .from("walkin_candidates")
      .select("name, email")
      .eq("id", walkinId)
      .single();
    if (wErr || !w) throw new Error("Could not find that walk-in candidate.");
    candidate_email = w.email;
    candidate_name = w.name;
    application_id = null;
  } else if (rawId.startsWith("history:")) {
    const rest = rawId.replace("history:", "");
    const [email, name, position] = rest.split("::");
    candidate_email = email || null;
    candidate_name = name || null;
    history_position = position || null;
    application_id = null;
    if (!candidate_email) throw new Error("Could not identify that candidate.");
  } else {
    application_id = rawId;
    const { data: app, error: appErr } = await supabase
      .from("job_applications")
      .select("candidate_name, candidate_email")
      .eq("id", application_id)
      .single();
    if (appErr || !app) throw new Error("Could not find that application.");
    candidate_email = app.candidate_email;
    candidate_name = app.candidate_name;
  }

  const round = Number(formData.get("round")) || 1;
  const interview_date = formData.get("interview_date") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;
  const position_label = (formData.get("role") as string) || history_position || null;
  const interviewer_name = (formData.get("interviewer_name") as string) || null;
  const source = (formData.get("source") as string) || null;

  const { error } = await supabase.from("interview_entries").insert({
    application_id,
    candidate_email,
    candidate_name,
    interviewer_id: user?.id,
    interviewer_name,
    round,
    interview_date,
    outcome,
    feedback,
    position_label,
    source,
  });
  if (error) throw new Error(`Failed to save interview: ${error.message}`);

  if (outcome === "passed") {
    const { error: nextError } = await supabase.from("interview_entries").insert({
      application_id,
      candidate_email,
      candidate_name,
      interviewer_id: null,
      interviewer_name: null,
      round: round + 1,
      interview_date: null,
      outcome: "pending",
      feedback: null,
      position_label,
      source,
    });
    if (nextError) throw new Error(`Saved this round, but failed to queue the next round: ${nextError.message}`);
  }

  revalidatePath("/interviews");
  revalidatePath("/daily-interview");
}

export async function updateInterviewOutcome(formData: FormData) {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr", "interviewer"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or interviewer can update interviews.");
  }

  const id = formData.get("id") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;
  const round = Number(formData.get("round")) || 1;
  const interview_date = formData.get("interview_date") as string;

  const supabase = createClient();
  const { error } = await supabase
    .from("interview_entries")
    .update({ outcome, feedback, round, interview_date })
    .eq("id", id);
  if (error) throw new Error(`Failed to update interview: ${error.message}`);
  revalidatePath("/interviews");
  revalidatePath("/daily-interview");
}