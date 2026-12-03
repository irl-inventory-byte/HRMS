import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { raiseHiringRequest, decideHiringRequest, markHiringRequestFulfilled } from "./actions";

export default async function HiringRequestsPage() {
  const supabase = createClient();
  const { role, email } = await getCurrentUserAndRole();

  const { data: requests } = await supabase
    .from("hiring_requests")
    .select("*")
    .order("created_at", { ascending: false });

  const isAdminOrHr = role === "admin" || role === "hr";
  const myApprovals = (requests ?? []).filter(
    (r) => (r.approver_email ?? "").toLowerCase() === (email ?? "").toLowerCase() && r.status === "pending_manager"
  );
  const visibleRequests = isAdminOrHr
    ? requests ?? []
    : (requests ?? []).filter(
        (r) =>
          (r.requested_by_email ?? "").toLowerCase() === (email ?? "").toLowerCase() ||
          (r.approver_email ?? "").toLowerCase() === (email ?? "").toLowerCase()
      );

  const statusBadge = (status: string) => {
    const label = status.replace(/_/g, " ");
    return <span className="badge">{label}</span>;
  };

  return (
    <>
      <header className="top"><h1>Interviewer Dashboard</h1></header>

      <div className="card">
        <h4>Raise a hiring request</h4>
        <form action={raiseHiringRequest}>
          <label>Position title</label>
          <input name="position_title" required placeholder="e.g. Data Analyst" />
          <label>Number of vacancies</label>
          <input name="vacancies" type="number" min={1} defaultValue={1} required />
          <button type="submit">Raise request</button>
        </form>
      </div>

      {myApprovals.length > 0 && (
        <div className="card" style={{ borderColor: "var(--accent, #6D89F4)" }}>
          <h4>Awaiting your approval</h4>
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Position</th>
                <th>Vacancies</th>
                <th>Requested by</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {myApprovals.map((r) => (
                <tr key={r.id}>
                  <td>{r.request_type === "replacement" ? "Replacement" : "New opening"}</td>
                  <td>{r.position_title}</td>
                  <td>{r.vacancies}</td>
                  <td>{r.requested_by_name ?? r.requested_by_email ?? "—"}</td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <form action={decideHiringRequest}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="decision" value="yes" />
                        <button type="submit">Approve</button>
                      </form>
                      <form action={decideHiringRequest}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="decision" value="no" />
                        <button type="submit">Reject</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="tablecard" style={{ overflowX: "auto" }}>
        <h4>All hiring requests</h4>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>Type</th>
              <th>Position</th>
              <th>Vacancies</th>
              <th>Requested by</th>
              <th>Replaced employee</th>
              <th>Approver</th>
              <th>Status</th>
              {isAdminOrHr && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {visibleRequests.map((r) => (
              <tr key={r.id}>
                <td>{r.request_type === "replacement" ? "Replacement" : "New opening"}</td>
                <td>{r.position_title}</td>
                <td>{r.vacancies}</td>
                <td>{r.requested_by_name ?? r.requested_by_email ?? "—"}</td>
                <td>{r.replaced_employee_name ?? "—"}</td>
                <td>{r.approver_name ?? r.approver_email ?? "—"}</td>
                <td>{statusBadge(r.status)}</td>
                {isAdminOrHr && (
                  <td>
                    {r.status === "awaiting_hr" && (
                      <form action={markHiringRequestFulfilled}>
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit">Mark fulfilled</button>
                      </form>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {visibleRequests.length === 0 && (
              <tr><td colSpan={isAdminOrHr ? 8 : 7}>No hiring requests yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}