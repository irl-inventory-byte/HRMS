import { createClient } from "@/lib/supabase/server";
import { WalkInCandidate } from "@/types/hrms";
import { addWalkIn, advanceQueue } from "./actions";
import { recordInterview } from "../interviews/actions";
import LogInterviewForm from "../interviews/LogInterviewForm";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import CheckInQR from "./CheckInQR";

export default async function WalkInPage() {
  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: queue } = (await supabase
    .from("walkin_candidates")
    .select("*")
    .order("created_at", { ascending: false })) as { data: WalkInCandidate[] | null };

  const emails = (queue ?? []).map((c) => c.email);

  const { data: priorHistory } = emails.length
    ? await supabase.from("job_applications").select("candidate_email, status").in("candidate_email", emails)
    : { data: [] };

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
  const { data: allInterviews } = emails.length
    ? await supabase.from("interview_entries").select("*").in("candidate_email", emails)
    : { data: [] };

  const walkinInterviews = allInterviews ?? [];
  const total = walkinInterviews.length;
  const passed = walkinInterviews.filter((i) => i.outcome === "passed").length;
  const rejected = walkinInterviews.filter((i) => i.outcome === "rejected").length;
  const pending = walkinInterviews.filter((i) => i.outcome === "pending").length;

  const todaysInterviews = walkinInterviews
    .filter((i) => i.interview_date === today)
    .map((i) => {
      const w = (queue ?? []).find((q) => q.email === i.candidate_email);
      return {
        id: i.id,
        candidate_name: i.candidate_name ?? w?.name ?? "Walk-in",
        position: i.position_label ?? w?.position_applied ?? "—",
        round: i.round,
        outcome: i.outcome,
      };
    });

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

  const { data: managers } = await supabase
    .from("people")
    .select("id, full_name, email")
    .eq("role", "manager")
    .eq("status", "active")
    .order("full_name");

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
        />
      </header>

      <div className="tiles">
        <div className="tile"><div className="tile-value">{total}</div><div className="tile-label">Interviews</div></div>
        <div className="tile" style={{ borderTop: "3px solid #2ecc71" }}><div className="tile-value">{passed}</div><div className="tile-label">Selected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2493d" }}><div className="tile-value">{rejected}</div><div className="tile-label">Rejected</div></div>
        <div className="tile" style={{ borderTop: "3px solid #e2a33d" }}><div className="tile-value">{pending}</div><div className="tile-label">Pending</div></div>
      </div>

      <CheckInQR url="https://hrms-nine-pied.vercel.app/checkin" />

      <div className="card">
        <h4>Load candidate</h4>
        <form action={addWalkIn}>
          <label>Name</label><input name="name" required />
          <label>Email</label><input name="email" type="email" required />
          <label>Phone</label><input name="phone" />
          <label>Position applied for</label><input name="position_applied" required />
          <label>Source</label>
          <input name="source" defaultValue="Walk-in" placeholder="e.g. Walk-in, Referral, Naukri" />
          <button type="submit">Add to queue</button>
        </form>
      </div>

      <h4 style={{ margin: "20px 0 8px" }}>Today&apos;s interviews ({today})</h4>
      <div className="tablecard" style={{ overflowX: "auto", marginBottom: 20 }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Position</th>
              <th>Round</th>
              <th>Outcome</th>
            </tr>
          </thead>
          <tbody>
            {todaysInterviews.map((t) => (
              <tr key={t.id}>
                <td>{t.candidate_name}</td>
                <td>{t.position}</td>
                <td>{t.round}</td>
                <td><span className="badge">{t.outcome}</span></td>
              </tr>
            ))}
            {todaysInterviews.length === 0 && (
              <tr><td colSpan={4}>No interviews logged for today yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h4 style={{ margin: "20px 0 8px" }}>Queue</h4>
      <div className="tablecard" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "12%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Position</th>
              <th>Source</th>
              <th>Status</th>
              <th>Prior history</th>
              <th>Exit cooldown</th>
              <th>Added</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td style={{ wordBreak: "break-word" }}>{row.name}</td>
                <td style={{ wordBreak: "break-word", fontSize: 12 }}>{row.email}</td>
                <td style={{ wordBreak: "break-word" }}>{row.position_applied}</td>
                <td style={{ wordBreak: "break-word" }}>{row.source ?? "—"}</td>
                <td><span className="badge">{row.queue_status}</span></td>
                <td>{row.priorHistory}</td>
                <td>{String(row.cooldown ?? "—")}</td>
                <td style={{ whiteSpace: "nowrap" }}>{row.created_at ? row.created_at.slice(0, 10) : "—"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <form action={advanceQueue.bind(null, row.id, "in_progress")}>
                      <button type="submit">Start</button>
                    </form>
                    <form action={advanceQueue.bind(null, row.id, "done")}>
                      <button type="submit">Done</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9}>Queue is empty.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}