"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { getFreshAccessToken, createCalendarEvent } from "@/lib/google-calendar";

export async function confirmAndBookSlot(formData: FormData) {
  const { email } = await getCurrentUserAndRole();
  if (!email) throw new Error("You must be signed in to confirm this interview.");

  const token = formData.get("token") as string;
  const date = formData.get("date") as string;
  const time = formData.get("time") as string;

  if (!date || !time) throw new Error("Please pick both a date and a time.");

  const supabase = createClient();
  const { data: row, error: findErr } = await supabase
    .from("interview_entries")
    .select("*")
    .eq("confirm_token", token)
    .maybeSingle();
  if (findErr || !row) throw new Error("This confirmation link is invalid or has already been used.");

  if ((row.manager_email ?? "").toLowerCase() !== email.toLowerCase()) {
    throw new Error("This interview isn't assigned to your account.");
  }

  const { data: tokenRow } = await supabase
    .from("google_oauth_tokens")
    .select("refresh_token")
    .eq("manager_email", email)
    .maybeSingle();
  if (!tokenRow?.refresh_token) {
    throw new Error("Google Calendar isn't connected yet. Please connect it first.");
  }

  const startISO = `${date}T${time}:00`;
  const startDate = new Date(`${date}T${time}:00+05:30`);
  const endDate = new Date(startDate.getTime() + 45 * 60 * 1000);
  const endISO = endDate.toISOString().slice(0, 19);

  const { access_token } = await getFreshAccessToken(tokenRow.refresh_token);

  const event = await createCalendarEvent(access_token, {
    summary: `Interview round ${row.round} — ${row.candidate_name ?? row.candidate_email}`,
    description: `Role: ${row.position_label ?? "—"}\nRound: ${row.round}\nCandidate email: ${row.candidate_email ?? "—"}`,
    startISO,
    endISO,
    attendeeEmails: [email, row.candidate_email].filter(Boolean) as string[],
  });

  const { error: updateErr } = await supabase
    .from("interview_entries")
    .update({
      manager_confirmed: "yes",
      interview_date: date,
      calendar_event_id: event.id,
      calendar_event_link: event.htmlLink,
    })
    .eq("id", row.id);
  if (updateErr) throw new Error(`Booked on Google Calendar, but failed to update the interview record: ${updateErr.message}`);

  revalidatePath(`/schedule-interview/${token}`);
  revalidatePath("/interviews");
  revalidatePath("/daily-interview");

  return { eventLink: event.htmlLink as string };
}