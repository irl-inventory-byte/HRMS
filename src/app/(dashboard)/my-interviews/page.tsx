import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import MyInterviewsTable from "./MyInterviewsTable";
import AwaitingSchedulingList from "./AwaitingSchedulingList";

export default async function MyInterviewsPage() {
  const { email } = await getCurrentUserAndRole();
  const supabase = createClient();

  const { data: me } = email
    ? await supabase.from("allowed_users").select("full_name").ilike("email", email).maybeSingle()
    : { data: null };

  const { data: interviews } = email
    ? await supabase
        .from("interview_entries")
        .select("*")
        .ilike("manager_email", email)
        .order("interview_date", { ascending: true, nullsFirst: false })
    : { data: [] };

  const rows = (interviews ?? []).map((i) => ({
    id: i.id,
    candidate_name: i.candidate_name ?? "Walk-in",
    candidate_email: i.candidate_email,
    position: i.position_label ?? "—",
    round: i.round,
    interview_date: i.interview_date,
    outcome: i.outcome,
    feedback: i.feedback,
  }));

  const total = rows.length;
  const passed = rows.filter((r) => r.outcome === "passed").length;
  const rejected = rows.filter((r) => r.outcome === "rejected").length;
  const pending = rows.filter((r) => r.outcome === "pending").length;

  // Candidates who've passed a round and are waiting on this manager to pick a
  // date/time and book the next round's interview on Google Calendar. Surfaced
  // here so a manager can see and schedule any of them directly in the app,
  // instead of having to dig up the individual confirmation email for each one.
  const awaitingScheduling = (interviews ?? [])
    .filter((i) => i.manager_confirmed === "pending" && i.confirm_token)
    .map((i) => ({
      id: i.id,
      candidate_name: i.candidate_name ?? "Walk-in",
      position: i.position_label ?? "—",
      round: i.round,
      confirm_token: i.confirm_token as string,
    }));

  return (
    <>
      <header className="top">
        <h1>My Interviews</h1>
        <p style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 4 }}>
          Interviews assigned to you for the next round.
        </p>
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Assigned</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
      </div>

      {awaitingScheduling.length > 0 && (
        <>
          <h4 style={{ margin: "24px 0 8px" }}>Candidates awaiting scheduling</h4>
          <AwaitingSchedulingList rows={awaitingScheduling} />
        </>
      )}

      <h4 style={{ margin: "24px 0 8px" }}>All assigned interviews</h4>
      <MyInterviewsTable rows={rows} managerName={me?.full_name ?? email ?? "—"} />
    </>
  );
}