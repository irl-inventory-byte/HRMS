"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { getFreshAccessToken, createCalendarEvent } from "@/lib/google-calendar";

export async function confirmAndBookSlot(
  formData: FormData
): Promise<{ ok: true; eventLink: string } | { ok: false; error: string }> {
  try {
    const { email } = await getCurrentUserAndRole();
    if (!email) return { ok: false, error: "You must be signed in to confirm this interview." };

    const token = formData.get("token") as string;
    const date = formData.get("date") as string;
    const time = formData.get("time") as string;

    if (!date || !time) return { ok: false, error: "Please pick both a date and a time." };

    const supabase = createClient();
    const { data: row, error: findErr } = await supabase
      .from("interview_entries")
      .select("*")
      .eq("confirm_token", token)
      .maybeSingle();
    if (findErr || !row) return { ok: false, error: "This confirmation link is invalid or has already been used." };

    if ((row.manager_email ?? "").toLowerCase() !== email.toLowerCase()) {
      return { ok: false, error: "This interview isn't assigned to your account." };
    }

    const { data: tokenRow } = await supabase
      .from("google_oauth_tokens")
      .select("refresh_token")
      .eq("manager_email", email)
      .maybeSingle();
    if (!tokenRow?.refresh_token) {
      return { ok: false, error: "Google Calendar isn't connected yet. Please connect it first." };
    }

    const startISO = `${date}T${time}:00`;

    // Compute the end time 45 minutes later, staying in local (IST) wall-clock
    // time the whole way through — do NOT round-trip through toISOString(),
    // which converts to UTC and silently shifts the time by +05:30.
    const [hh, mm] = time.split(":").map(Number);
    const totalMinutes = hh * 60 + mm + 45;
    const endHH = Math.floor(totalMinutes / 60) % 24;
    const endMM = totalMinutes % 60;
    const dayOverflow = Math.floor(totalMinutes / (24 * 60));

    const endDateObj = new Date(`${date}T00:00:00`);
    endDateObj.setDate(endDateObj.getDate() + dayOverflow);
    const endDateStr = endDateObj.toISOString().slice(0, 10);

    const endISO = `${endDateStr}T${String(endHH).padStart(2, "0")}:${String(endMM).padStart(2, "0")}:00`;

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
    if (updateErr) {
      return {
        ok: false,
        error: `Booked on Google Calendar, but failed to update the interview record: ${updateErr.message}`,
      };
    }

    revalidatePath(`/schedule-interview/${token}`);
    revalidatePath("/interviews");
    revalidatePath("/daily-interview");

    return { ok: true, eventLink: event.htmlLink as string };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error while booking the interview.";
    return { ok: false, error: msg };
  }
}