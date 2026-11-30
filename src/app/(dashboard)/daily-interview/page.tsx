import { createClient } from "@/lib/supabase/server";
import DailyInterviewTable from "./DailyInterviewTable";
import LogInterviewForm from "../interviews/LogInterviewForm";
import { recordInterview } from "../interviews/actions";

export default async function DailyInterviewPage() {
  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: interviews }, { data: applications }, { data: walkins }] = await Promise.all([
    supabase.from("interview_entries").select("*").eq("interview_date", today).order("created_at", { ascending: false }),
    supabase.from("job_applications").select("*, job_openings(title)"),
    supabase.from("walkin_candidates").select("id, name, email, position_applied").neq("queue_status", "done"),
  ]);

  const interviewerIds = Array.from(new Set((interviews ?? []).map((i) => i.interviewer_id).filter(Boolean)));
  const { data: interviewerProfiles } = interviewerIds.length
    ? await supabase.from("profiles").select("id, email").in("id", interviewerIds)
    : { data: [] };
  const interviewerEmailMap = new Map((interviewerProfiles ?? []).map((p) => [p.id, p.email]));

  const appIds = Array.from(new Set((interviews ?? []).map((i) => i.application_id).filter(Boolean)));
  const appById = new Map((applications ?? []).filter((a) => appIds.includes(a.id)).map((a) => [a.id, a]));

  const rows = (interviews ?? []).map((i) => {
    const app = i.application_id ? appById.get(i.application_id) : null;
    return {
      id: i.id,
      candidate_name: app?.candidate_name ?? i.candidate_name ?? "Walk-in",
      candidate_email: i.candidate_email,
      position: app?.job_openings?.title ?? i.position_label ?? "—",
      round: i.round,
      interviewer: interviewerEmailMap.get(i.interviewer_id) ?? i.interviewer_name ?? "—",
      outcome: i.outcome,
      feedback: i.feedback,
    };
  });

  const total = rows.length;
  const passed = rows.filter((r) => r.outcome === "passed").length;
  const rejected = rows.filter((r) => r.outcome === "rejected").length;
  const pending = rows.filter((r) => r.outcome === "pending").length;

  return (
    <>
      <header className="top" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1>Daily Interview</h1>
          <p style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 4 }}>
            Interviews scheduled or logged for today ({today}).
          </p>
        </div>
        <LogInterviewForm
          recordInterview={recordInterview}
          applications={applications ?? []}
          walkins={walkins ?? []}
        />
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Today's interviews</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
      </div>

      <DailyInterviewTable rows={rows} />
    </>
  );
}