import { createClient } from "@/lib/supabase/server";
import { recordInterview } from "./actions";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import { getCurrentUserDisplayName } from "@/lib/current-user";
import InterviewsTable from "./InterviewsTable";
import LogInterviewForm from "./LogInterviewForm";

export default async function InterviewsPage() {
  const supabase = createClient();

  const [{ data: applications }, { data: interviews }, { data: walkins }, { data: managers }] = await Promise.all([
    supabase.from("job_applications").select("*, job_openings(title)"),
    supabase.from("interview_entries").select("*").order("interview_date", { ascending: false }),
    supabase.from("walkin_candidates").select("id, name, email, position_applied").neq("queue_status", "done"),
    supabase.from("people").select("id, full_name, email").eq("role", "manager").eq("status", "active").order("full_name"),
  ]);

  const currentUserName = (await getCurrentUserDisplayName()) ?? "";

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

  const appById = new Map((applications ?? []).map((a) => [a.id, a]));

  const rejectionCounts = new Map<string, number>();
  for (const i of interviews ?? []) {
    if (i.outcome === "rejected") {
      rejectionCounts.set(i.candidate_email, (rejectionCounts.get(i.candidate_email) ?? 0) + 1);
    }
  }

  const allEmails = [
    ...(applications ?? []).map((a) => a.candidate_email),
    ...(walkins ?? []).map((w) => w.email),
    ...(interviews ?? []).map((i) => i.candidate_email),
  ];
  const cooldownMap = await getExitCooldownMap(allEmails);

  const rows = (interviews ?? []).map((i) => {
    const app = i.application_id ? appById.get(i.application_id) : null;
    const cooldown = cooldownMap.get((i.candidate_email ?? "").toLowerCase()) ?? null;
    return {
      id: i.id,
      candidate_name: app?.candidate_name ?? i.candidate_name ?? "Walk-in",
      candidate_email: i.candidate_email,
      candidate_phone: app?.candidate_phone ?? i.candidate_phone ?? null,
      position: app?.job_openings?.title ?? i.position_label ?? "—",
      round: i.round,
      interview_date: i.interview_date,
      interviewer: interviewerDisplay(i.interviewer_id, i.interviewer_name),
      outcome: i.outcome,
      feedback: i.feedback,
      rejectionCount: rejectionCounts.get(i.candidate_email) ?? 0,
      cooldown,
      source: i.source || (i.application_id ? "Job application" : "Walk-in"),
    };
  });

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

  const flagLabel = (email: string | null | undefined) =>
    email && cooldownMap.has(email.toLowerCase()) ? "⚠ EXIT COOLDOWN — " : "";

  const taggedApplications = (applications ?? []).map((a) => ({
    id: a.id,
    candidate_name: `${flagLabel(a.candidate_email)}${a.candidate_name}`,
    candidate_email: a.candidate_email,
  }));
  const taggedWalkins = (walkins ?? []).map((w) => ({
    id: w.id,
    name: `${flagLabel(w.email)}${w.name}`,
    email: w.email,
    position_applied: w.position_applied,
  }));
  const taggedHistory = history.map((h) => ({
    ...h,
    name: `${flagLabel(h.email)}${h.name}`,
  }));

  // Walk-in candidates who have checked in but have no interview_entries row
  // yet (i.e. not interviewed at all) — these aren't in `rows`, so count
  // them separately and fold them into the tiles as "awaiting interview".
  const interviewedEmails = new Set((interviews ?? []).map((i) => (i.candidate_email ?? "").toLowerCase()));
  const awaitingWalkins = (walkins ?? []).filter(
    (w) => !interviewedEmails.has((w.email ?? "").toLowerCase())
  );
  const awaitingCount = awaitingWalkins.length;

  const total = rows.length + awaitingCount;
  const passed = rows.filter((r) => r.outcome === "passed").length;
  const rejected = rows.filter((r) => r.outcome === "rejected").length;
  // "Pending" = logged interviews with no outcome yet, plus walk-ins that
  // haven't been interviewed at all yet.
  const pending = rows.filter((r) => r.outcome === "pending").length + awaitingCount;
  const fromWalkIn = rows.filter((r) => r.source === "Walk-in").length + awaitingCount;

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
          applications={taggedApplications}
          walkins={taggedWalkins}
          history={taggedHistory}
          managers={managers ?? []}
          currentUserName={currentUserName}
        />
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Total interviews</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
        <div className="tile" style={{ borderTop: "3px solid #6D89F4" }}><div className="tile-value">{fromWalkIn}</div><div className="tile-label">From Walk-in</div></div>
      </div>

      <InterviewsTable rows={rows} />
    </>
  );
}