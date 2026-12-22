"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/current-user";
import { assertCanUpdateInterview } from "@/lib/interview-access";
import { sendEmail } from "@/lib/send-email";
import { getSiteUrl } from "@/lib/site-url";

export async function recordInterview(formData: FormData) {
  const { user } = await requireRole(["admin", "hr", "interviewer"], "Only admin, HR, or interviewer can log interviews.");

  const rawId = formData.get("application_id") as string;
  let application_id: string | null = null;
  let candidate_email: string | null = null;
  let candidate_name: string | null = null;
  let history_position: string | null = null;

  if (rawId.startsWith("walkin:")) {
    const walkinId = rawId.replace("walkin:", "");
    const w = await queryOne<{ name: string; email: string }>(
      "SELECT name, email FROM walkin_candidates WHERE id::text = $1",
      [walkinId]
    );
    if (!w) throw new Error("Could not find that walk-in candidate.");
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
    const app = await queryOne<{ candidate_name: string; candidate_email: string }>(
      "SELECT candidate_name, candidate_email FROM job_applications WHERE id::text = $1",
      [application_id]
    );
    if (!app) throw new Error("Could not find that application.");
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

  try {
    await query(
      `INSERT INTO interview_entries (
         application_id, candidate_email, candidate_name, interviewer_id, interviewer_name,
         round, interview_date, outcome, feedback, position_label, source
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [application_id, candidate_email, candidate_name, user.id, interviewer_name, round,
       interview_date || null, outcome, feedback, position_label, source]
    );
  } catch (err) {
    throw new Error(`Failed to save interview: ${err instanceof Error ? err.message : "unknown error"}`);
  }

  if (outcome === "passed") {
    const manager_id = (formData.get("manager_id") as string) || null;
    const manager_name = (formData.get("manager_name") as string) || null;
    const manager_email = (formData.get("manager_email") as string) || null;
    const next_round_date = (formData.get("next_round_date") as string) || null;
    const confirm_token = randomUUID();

    try {
      await query(
        `INSERT INTO interview_entries (
           application_id, candidate_email, candidate_name, interviewer_id, interviewer_name,
           round, interview_date, outcome, feedback, position_label, source,
           manager_id, manager_name, manager_email, manager_confirmed, confirm_token
         ) VALUES ($1,$2,$3,NULL,NULL,$4,$5,'pending',NULL,$6,$7,$8,$9,$10,$11,$12)`,
        [application_id, candidate_email, candidate_name, round + 1, next_round_date, position_label, source,
         manager_id, manager_name, manager_email, manager_email ? "pending" : null, manager_email ? confirm_token : null]
      );
    } catch (err) {
      throw new Error(`Saved this round, but failed to queue the next round: ${err instanceof Error ? err.message : "unknown error"}`);
    }

    if (manager_email) {
      const SITE_URL = await getSiteUrl();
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
  const current = await requireRole(["admin", "hr", "interviewer"], "Only admin, HR, or interviewer can update interviews.");

  const id = formData.get("id") as string;
  const outcome = formData.get("outcome") as string;
  const feedback = formData.get("feedback") as string;
  const round = Number(formData.get("round")) || 1;
  const interview_date = formData.get("interview_date") as string;

  await assertCanUpdateInterview(current, id);
  await query(
    "UPDATE interview_entries SET outcome = $1, feedback = $2, round = $3, interview_date = $4 WHERE id = $5",
    [outcome, feedback, round, interview_date || null, id]
  );
  revalidatePath("/interviews");
  revalidatePath("/daily-interview");
}