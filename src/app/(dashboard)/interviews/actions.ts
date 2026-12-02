"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";

const SITE_URL = "https://hrms-nine-pied.vercel.app";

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
    const manager_id = (formData.get("manager_id") as string) || null;
    const manager_name = (formData.get("manager_name") as string) || null;
    const manager_email = (formData.get("manager_email") as string) || null;
    const next_round_date = (formData.get("next_round_date") as string) || null;
    const confirm_token = randomUUID();

    const { data: nextRow, error: nextError } = await supabase
      .from("interview_entries")
      .insert({
        application_id,
        candidate_email,
        candidate_name,
        interviewer_id: null,
        interviewer_name: null,
        round: round + 1,
        interview_date: next_round_date,
        outcome: "pending",
        feedback: null,
        position_label,
        source,
        manager_id,
        manager_name,
        manager_email,
        manager_confirmed: manager_email ? "pending" : null,
        confirm_token: manager_email ? confirm_token : null,
      })
      .select("id")
      .single();

    if (nextError) throw new Error(`Saved this round, but failed to queue the next round: ${nextError.message}`);

    if (manager_email) {
      const yesUrl = `${SITE_URL}/api/interview-confirm?token=${confirm_token}&decision=yes`;
      const noUrl = `${SITE_URL}/api/interview-confirm?token=${confirm_token}&decision=no`;
      const dateLine = next_round_date ? `on <strong>${next_round_date}</strong>` : "— no date proposed yet";

      await sendEmail({
        to: manager_email,
        subject: `Interview round ${round + 1} confirmation needed — ${candidate_name ?? candidate_email}`,
        html: `
          <p>Hi ${manager_name ?? ""},</p>
          <p><strong>${candidate_name ?? candidate_email}</strong> was selected in round ${round} for
          <strong>${position_label ?? "an open role"}</strong>. Could you confirm you're available for round ${round + 1} ${dateLine}?</p>
          <p>
            <a href="${yesUrl}" style="background:#2952EF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;margin-right:10px;">Yes, I'll take it</a>
            <a href="${noUrl}" style="background:#999;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">No, reassign</a>
          </p>
          <p style="color:#888;font-size:12px;">Sent automatically by the HRMS interview pipeline.</p>
        `,
      });
    }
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