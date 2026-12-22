import { query } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import { getVisibleProfileEmails } from "@/lib/interview-access";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import DailyInterviewTable from "./DailyInterviewTable";
import LogInterviewForm from "../interviews/LogInterviewForm";
import { recordInterview } from "../interviews/actions";

export default async function DailyInterviewPage() {
  const current = await requireStaffPage();
  const today = new Date().toISOString().slice(0, 10);

  const [interviews, applications, walkins, allInterviews, managers] = await Promise.all([
    query("SELECT * FROM interview_entries WHERE interview_date = $1 ORDER BY created_at DESC", [today]),
    query(
      `SELECT a.*, CASE WHEN j.id IS NULL THEN NULL ELSE json_build_object('title', j.title) END AS job_openings
         FROM job_applications a LEFT JOIN job_openings j ON j.id = a.job_opening_id`
    ),
    query("SELECT id, name, email, position_applied, source FROM walkin_candidates WHERE queue_status <> 'done'"),
    query("SELECT * FROM interview_entries"),
    query<{ id: string; full_name: string; email: string }>(
      "SELECT id, full_name, email FROM people WHERE role = 'manager' AND status = 'active' ORDER BY full_name"
    ),
  ]);

  const interviewerIds = Array.from(new Set((interviews ?? []).map((i) => i.interviewer_id).filter(Boolean))) as string[];
  const [interviewerProfiles, allowedUsers] = await Promise.all([
    getVisibleProfileEmails(current, interviewerIds),
    query<{ email: string; full_name: string }>("SELECT email, full_name FROM allowed_users"),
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