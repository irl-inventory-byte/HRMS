import { queryOne } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import ScheduleForm from "./ScheduleForm";

export default async function ScheduleInterviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { email } = await requireStaffPage();

  const row = await queryOne("SELECT * FROM interview_entries WHERE confirm_token = $1", [token]);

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

  const googleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
  const tokenRow = await queryOne(
    "SELECT manager_email FROM google_oauth_tokens WHERE lower(manager_email) = lower($1)",
    [email]
  );

  const googleConnected = !!tokenRow;

  return (
    <>
      <header className="top"><h1>Schedule interview</h1></header>
      <div className="card" style={{ maxWidth: 480 }}>
        <p>
          <strong>{row.candidate_name ?? row.candidate_email}</strong> — round {row.round}, {row.position_label ?? "role"}
        </p>

        {!googleConfigured ? (
          <p style={{ color: "var(--text-dim)", fontSize: 13 }}>
            Google Calendar booking isn&apos;t set up for this app yet. Ask an admin to add the Google Calendar
            settings, then come back to this link.
          </p>
        ) : !googleConnected ? (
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