import { createClient } from "@/lib/supabase/server";
import { WalkInCandidate } from "@/types/hrms";
import { addWalkIn, advanceQueue } from "./actions";
import { getExitCooldownMap } from "@/lib/exit-cooldown";
import CheckInQR from "./CheckInQR";

export default async function WalkInPage() {
  const supabase = createClient();
  const { data: queue } = await supabase
    .from("walkin_candidates")
    .select("*")
    .order("created_at", { ascending: false }) as { data: WalkInCandidate[] | null };

  const emails = (queue ?? []).map((c) => c.email);
  const { data: priorHistory } = emails.length
    ? await supabase
        .from("job_applications")
        .select("candidate_email, status")
        .in("candidate_email", emails)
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

  return (
    <>
      <header className="top"><h1>Walk-in Interview Queue</h1></header>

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

      <div className="card">
        <h4>Queue</h4>
        <table>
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
                <td>{row.name}</td>
                <td>{row.email}</td>
                <td>{row.position_applied}</td>
                <td>{row.source ?? "—"}</td>
                <td>{row.queue_status}</td>
                <td>{row.priorHistory}</td>
                <td>{String(row.cooldown ?? "—")}</td>
                <td>{row.created_at ? row.created_at.slice(0, 10) : "—"}</td>
                <td>
                  <form action={advanceQueue.bind(null, row.id, "in_progress")} style={{ display: "inline" }}>
                    <button type="submit">Start</button>
                  </form>{" "}
                  <form action={advanceQueue.bind(null, row.id, "done")} style={{ display: "inline" }}>
                    <button type="submit">Done</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}