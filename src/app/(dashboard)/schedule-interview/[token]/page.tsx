import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import ScheduleForm from "./ScheduleForm";

export default async function ScheduleInterviewPage({ params }: { params: { token: string } }) {
  const { token } = params;
  const supabase = createClient();
  const { email } = await getCurrentUserAndRole();

  const { data: row } = await supabase
    .from("interview_entries")
    .select("*")
    .eq("confirm_token", token)
    .maybeSingle();

  if (!row) {
    return (
      <>
        <header className="top"><h1>Schedule interview</h1></header>
        <div className="card">This confirmation link is invalid or has already been used.</div>
      </>
    );
  }

  if ((row.manager_email ?? "").toLowerCase() !== (email ?? "").toLowerCase()) {
    return (
      <>
        <header className="top"><h1>Schedule interview</h1></header>
        <div className="card">This interview isn&apos;t assigned to your account ({email ?? "not signed in"}).</div>
      </>
    );
  }

  if (row.manager_confirmed === "yes") {
    return (
      <>
        <header className="top"><h1>Schedule interview</h1></header>
        <div className="card">
          <p>You&apos;ve already confirmed this interview for {row.interview_date}.</p>
          {row.calendar_event_link && (
            <p><a href={row.calendar_event_link} target="_blank" rel="noreferrer">View on Google Calendar</a></p>
          )}
        </div>
      </>
    );
  }

  const { data: tokenRow } = await supabase
    .from("google_oauth_tokens")
    .select("manager_email")
    .eq("manager_email", email)
    .maybeSingle();

  const googleConnected = !!tokenRow;

  return (
    <>
      <header className="top"><h1>Schedule interview</h1></header>
      <div className="card" style={{ maxWidth: 480 }}>
        <p>
          <strong>{row.candidate_name ?? row.candidate_email}</strong> — round {row.round}, {row.position_label ?? "role"}
        </p>

        {!googleConnected ? (
          <>
            <p style={{ color: "var(--text-dim)", fontSize: 13 }}>
              Connect your Google Calendar once so interviews you confirm get booked automatically.
            </p>
            <a href={`/api/google-auth/start?next=/schedule-interview/${token}`}>
              <button type="button">Connect Google Calendar</button>
            </a>
          </>
        ) : (
          <ScheduleForm token={token} />
        )}
      </div>
    </>
  );
}