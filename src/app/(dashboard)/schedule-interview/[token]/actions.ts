"use server";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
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

    const row = await queryOne("SELECT * FROM interview_entries WHERE confirm_token = $1", [token]);
    if (!row) return { ok: false, error: "This confirmation link is invalid or has already been used." };

    if ((row.manager_email ?? "").toLowerCase() !== email.toLowerCase()) {
      return { ok: false, error: "This interview isn't assigned to your account." };
    }

    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return { ok: false, error: "Google Calendar booking isn't set up for this app yet. Ask an admin to add the Google Calendar settings." };
    }

    const tokenRow = await queryOne<{ refresh_token: string }>(
      "SELECT refresh_token FROM google_oauth_tokens WHERE lower(manager_email) = lower($1)",
      [email]
    );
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

    try {
      await query(
        `UPDATE interview_entries
            SET manager_confirmed = 'yes', interview_date = $1, calendar_event_id = $2, calendar_event_link = $3
          WHERE id = $4`,
        [date, event.id, event.htmlLink, row.id]
      );
    } catch (updateErr) {
      return {
        ok: false,
        error: `Booked on Google Calendar, but failed to update the interview record: ${updateErr instanceof Error ? updateErr.message : "unknown error"}`,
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