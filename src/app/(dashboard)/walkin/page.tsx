import { query } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import { getSiteUrl } from "@/lib/site-url";
import { WalkInCandidate } from "@/types/hrms";
import { addWalkIn, advanceQueue } from "./actions";
import { recordInterview } from "../interviews/actions";
import LogInterviewForm from "../interviews/LogInterviewForm";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import { getCurrentUserDisplayName } from "@/lib/current-user";
import CheckInQR from "./CheckInQR";
import WalkInQueueTable from "./WalkInQueueTable";
import AddWalkInForm from "./AddWalkInForm";

export default async function WalkInPage() {
  await requireStaffPage();

  const queue = await query<WalkInCandidate>("SELECT * FROM walkin_candidates ORDER BY created_at DESC");

  const emails = (queue ?? []).map((c) => c.email);

  const priorHistory = emails.length
    ? await query<{ candidate_email: string; status: string }>(
        "SELECT candidate_email, status FROM job_applications WHERE candidate_email = ANY($1::text[])",
        [emails]
      )
    : [];

  const historyByEmail = new Map<string, string[]>();
  for (const h of priorHistory ?? []) {
    const list = historyByEmail.get(h.candidate_email) ?? [];
    list.push(h.status);
    historyByEmail.set(h.candidate_email, list);
  }

  const cooldownMap = await getExitCooldownMap(emails);

  const rows = (queue ?? []).map((c) => {
    const cooldown = cooldownMap.get((c.email ?? "").toLowerCase()) ?? null;
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      position_applied: c.position_applied,
      source: c.source ?? null,
      queue_status: c.queue_status,
      created_at: c.created_at,
      priorHistory: (historyByEmail.get(c.email) ?? []).join(", ") || "none",
      cooldown,
    };
  });

  // Interviews tied to walk-in candidates (matched by email)
  const allInterviews = emails.length
    ? await query("SELECT * FROM interview_entries WHERE candidate_email = ANY($1::text[])", [emails])
    : [];

  const walkinInterviews = allInterviews ?? [];
  const total = walkinInterviews.length;
  const passed = walkinInterviews.filter((i) => i.outcome === "passed").length;
  const rejected = walkinInterviews.filter((i) => i.outcome === "rejected").length;
  const pending = walkinInterviews.filter((i) => i.outcome === "pending").length;

  // History + managers, for the Log Interview form
  const historyMap = new Map<string, { email: string; name: string; position: string; source: string; round: number }>();
  for (const i of walkinInterviews) {
    if (!i.candidate_email) continue;
    const w = (queue ?? []).find((q) => q.email === i.candidate_email);
    const name = i.candidate_name ?? w?.name ?? i.candidate_email;
    const position = i.position_label ?? w?.position_applied ?? "";
    const source = i.source ?? w?.source ?? "";
    const roundNum = i.round ?? 1;
    const existing = historyMap.get(i.candidate_email);
    if (!existing || roundNum >= existing.round) {
      historyMap.set(i.candidate_email, { email: i.candidate_email, name, position, source, round: roundNum });
    }
  }
  const history = Array.from(historyMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  const taggedWalkins = (queue ?? []).map((w) => ({
    id: w.id,
    name: w.name,
    email: w.email,
    position_applied: w.position_applied,
    source: w.source ?? "",
  }));

  const managers = await query<{ id: string; full_name: string; email: string }>(
    "SELECT id, full_name, email FROM people WHERE role = 'manager' AND status = 'active' ORDER BY full_name"
  );

  const currentUserName = (await getCurrentUserDisplayName()) ?? "";

  return (
    <>
      <header className="top" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1>Walk-in Interview Queue</h1>
        </div>
        <LogInterviewForm
          recordInterview={recordInterview}
          applications={[]}
          walkins={taggedWalkins}
          history={history}
          managers={managers ?? []}
          currentUserName={currentUserName}
        />
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Interviews</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
      </div>

      <CheckInQR url={`${await getSiteUrl()}/checkin`} />

      <div className="card">
        <h4>Load candidate</h4>
        <AddWalkInForm addWalkIn={addWalkIn} />
      </div>

      <h4 style={{ margin: "20px 0 8px" }}>Queue</h4>
      <WalkInQueueTable rows={rows} advanceQueue={advanceQueue} />
    </>
  );
}