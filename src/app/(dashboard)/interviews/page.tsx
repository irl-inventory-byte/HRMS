import { createClient } from "@/lib/supabase/server";
import { recordInterview } from "./actions";
import InterviewsTable from "./InterviewsTable";
import LogInterviewForm from "./LogInterviewForm";

export default async function InterviewsPage() {
  const supabase = createClient();

  const [{ data: applications }, { data: interviews }, { data: walkins }] = await Promise.all([
    supabase.from("job_applications").select("*, job_openings(title)"),
    supabase.from("interview_entries").select("*").order("interview_date", { ascending: false }),
    supabase.from("walkin_candidates").select("id, name, email, position_applied").neq("queue_status", "done"),
  ]);

  const interviewerIds = Array.from(new Set((interviews ?? []).map((i) => i.interviewer_id).filter(Boolean)));
  const { data: interviewerProfiles } = interviewerIds.length
    ? await supabase.from("profiles").select("id, email").in("id", interviewerIds)
    : { data: [] };
  const interviewerEmailMap = new Map((interviewerProfiles ?? []).map((p) => [p.id, p.email]));

  const appById = new Map((applications ?? []).map((a) => [a.id, a]));

  const rejectionCounts = new Map<string, number>();
  for (const i of interviews ?? []) {
    if (i.outcome === "rejected") {
      rejectionCounts.set(i.candidate_email, (rejectionCounts.get(i.candidate_email) ?? 0) + 1);
    }
  }

  const rows = (interviews ?? []).map((i) => {
    const app = i.application_id ? appById.get(i.application_id) : null;
    return {
      id: i.id,
      candidate_name: app?.candidate_name ?? i.candidate_name ?? "Walk-in",
      candidate_email: i.candidate_email,
      candidate_phone: app?.candidate_phone ?? i.candidate_phone ?? null,
      position: app?.job_openings?.title ?? i.position_label ?? "—",
      round: i.round,
      interview_date: i.interview_date,
      interviewer: interviewerEmailMap.get(i.interviewer_id) ?? i.interviewer_name ?? "—",
      outcome: i.outcome,
      feedback: i.feedback,
      rejectionCount: rejectionCounts.get(i.candidate_email) ?? 0,
    };
  });

  // Build "past interview history" list for the Log Interview dropdown —
  // one entry per candidate email, using their most recent round's details.
  const historyMap = new Map<string, { email: string; name: string; position: string; round: number }>();
  for (const i of interviews ?? []) {
    if (!i.candidate_email) continue;
    const app = i.application_id ? appById.get(i.application_id) : null;
    const name = app?.candidate_name ?? i.candidate_name ?? i.candidate_email;
    const position = app?.job_openings?.title ?? i.position_label ?? "";
    const roundNum = i.round ?? 1;
    const existing = historyMap.get(i.candidate_email);
    if (!existing || roundNum >= existing.round) {
      historyMap.set(i.candidate_email, { email: i.candidate_email, name, position, round: roundNum });
    }
  }
  const history = Array.from(historyMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  const total = rows.length;
  const passed = rows.filter((r) => r.outcome === "passed").length;
  const rejected = rows.filter((r) => r.outcome === "rejected").length;
  const pending = rows.filter((r) => r.outcome === "pending").length;

  return (
    <>
      <header className="top" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1>Interviews</h1>
          <p style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 4 }}>
            Full interview history across all candidates.
          </p>
        </div>
        <LogInterviewForm
          recordInterview={recordInterview}
          applications={applications ?? []}
          walkins={walkins ?? []}
          history={history}
        />
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Total interviews</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
      </div>

      <InterviewsTable rows={rows} />
    </>
  );
}