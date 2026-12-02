import { createClient } from "@/lib/supabase/server";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import DailyInterviewTable from "./DailyInterviewTable";
import LogInterviewForm from "../interviews/LogInterviewForm";
import { recordInterview } from "../interviews/actions";

export default async function DailyInterviewPage() {
  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: interviews }, { data: applications }, { data: walkins }, { data: allInterviews }, { data: managers }] = await Promise.all([
    supabase.from("interview_entries").select("*").eq("interview_date", today).order("created_at", { ascending: false }),
    supabase.from("job_applications").select("*, job_openings(title)"),
    supabase.from("walkin_candidates").select("id, name, email, position_applied, source").neq("queue_status", "done"),
    supabase.from("interview_entries").select("*"),
    supabase.from("people").select("id, full_name, email").eq("role", "manager").eq("status", "active").order("full_name"),
  ]);

  const interviewerIds = Array.from(new Set((interviews ?? []).map((i) => i.interviewer_id).filter(Boolean)));
  const [{ data: interviewerProfiles }, { data: allowedUsers }] = await Promise.all([
    interviewerIds.length
      ? supabase.from("profiles").select("id, email").in("id", interviewerIds)
      : Promise.resolve({ data: [] as { id: string; email: string }[] }),
    supabase.from("allowed_users").select("email, full_name"),
  ]);

  const nameByEmail = new Map((allowedUsers ?? []).map((u) => [(u.email ?? "").toLowerCase(), u.full_name]));
  const emailById = new Map((interviewerProfiles ?? []).map((p) => [p.id, p.email]));

  function interviewerDisplay(interviewerId: string | null, typedName: string | null) {
    if (typedName && typedName.trim()) return typedName.trim();
    const email = interviewerId ? emailById.get(interviewerId) : null;
    if (!email) return "—";
    const fullName = nameByEmail.get(email.toLowerCase());
    return fullName || email;
  }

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
      interviewer: interviewerDisplay(i.interviewer_id, i.interviewer_name),
      outcome: i.outcome,
      feedback: i.feedback,
    };
  });

  const allAppIds = Array.from(new Set((allInterviews ?? []).map((i) => i.application_id).filter(Boolean)));
  const allAppById = new Map((applications ?? []).filter((a) => allAppIds.includes(a.id)).map((a) => [a.id, a]));

  const historyMap = new Map<string, { email: string; name: string; position: string; source: string; round: number }>();
  for (const i of allInterviews ?? []) {
    if (!i.candidate_email) continue;
    const app = i.application_id ? allAppById.get(i.application_id) : null;
    const name = app?.candidate_name ?? i.candidate_name ?? i.candidate_email;
    const position = app?.job_openings?.title ?? i.position_label ?? "";
    const source = i.source ?? "";
    const roundNum = i.round ?? 1;
    const existing = historyMap.get(i.candidate_email);
    if (!existing || roundNum >= existing.round) {
      historyMap.set(i.candidate_email, { email: i.candidate_email, name, position, source, round: roundNum });
    }
  }
  const history = Array.from(historyMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  const allEmails = [
    ...(applications ?? []).map((a) => a.candidate_email),
    ...(walkins ?? []).map((w) => w.email),
    ...history.map((h) => h.email),
  ];
  const cooldownMap = await getExitCooldownMap(allEmails);
  const flagLabel = (email: string | null | undefined) =>
    email && cooldownMap.has(email.toLowerCase()) ? "⚠ EXIT COOLDOWN — " : "";

  const taggedApplications = (applications ?? []).map((a) => ({
    id: a.id,
    candidate_name: `${flagLabel(a.candidate_email)}${a.candidate_name}`,
    candidate_email: a.candidate_email,
    position: a.job_openings?.title ?? "",
  }));
  const taggedWalkins = (walkins ?? []).map((w) => ({
    id: w.id,
    name: `${flagLabel(w.email)}${w.name}`,
    email: w.email,
    position_applied: w.position_applied,
    source: w.source ?? "",
  }));
  const taggedHistory = history.map((h) => ({
    ...h,
    name: `${flagLabel(h.email)}${h.name}`,
  }));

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
          applications={taggedApplications}
          walkins={taggedWalkins}
          history={taggedHistory}
          managers={managers ?? []}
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