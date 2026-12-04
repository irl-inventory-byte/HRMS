import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = createClient();

  const [
    { count: employeeCount },
    { count: openJobs },
    { count: waiting },
    { data: employeesByDept },
    { data: openingsByDept },
  ] = await Promise.all([
    supabase.from("employees").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("job_openings").select("*", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("walkin_candidates").select("*", { count: "exact", head: true }).eq("queue_status", "waiting"),
    supabase.from("employees").select("org_unit, status"),
    supabase.from("job_openings").select("org_unit, vacancies, status"),
  ]);

  // Build one row per department, combining active-headcount and open-position data.
  const deptMap = new Map<
    string,
    { department: string; active: number; onLeave: number; exited: number; openPositions: number; openVacancies: number }
  >();

  function getDept(name: string) {
    const key = name || "Unassigned";
    if (!deptMap.has(key)) {
      deptMap.set(key, { department: key, active: 0, onLeave: 0, exited: 0, openPositions: 0, openVacancies: 0 });
    }
    return deptMap.get(key)!;
  }

  for (const e of employeesByDept ?? []) {
    const row = getDept(e.org_unit);
    if (e.status === "active") row.active += 1;
    else if (e.status === "on_leave") row.onLeave += 1;
    else if (e.status === "exited") row.exited += 1;
  }

  for (const j of openingsByDept ?? []) {
    if (j.status !== "open") continue;
    const row = getDept(j.org_unit);
    row.openPositions += 1;
    row.openVacancies += j.vacancies ?? 1;
  }

  const deptRows = Array.from(deptMap.values()).sort((a, b) => a.department.localeCompare(b.department));

  return (
    <>
      <header className="top"><h1>Dashboard</h1></header>
      <div className="tiles">
        <div className="tile">
          <div className="tile-label">Active employees</div>
          <div className="tile-value">{employeeCount ?? 0}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Open positions</div>
          <div className="tile-value">{openJobs ?? 0}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Walk-in candidates waiting</div>
          <div className="tile-value">{waiting ?? 0}</div>
        </div>
      </div>

      <h4 style={{ margin: "24px 0 8px" }}>Department breakdown</h4>
      <div className="tablecard" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>Department</th>
              <th>Active</th>
              <th>On leave</th>
              <th>Exited</th>
              <th>Open positions</th>
              <th>Open vacancies</th>
            </tr>
          </thead>
          <tbody>
            {deptRows.map((d) => (
              <tr key={d.department}>
                <td>{d.department}</td>
                <td>{d.active}</td>
                <td>{d.onLeave}</td>
                <td>{d.exited}</td>
                <td>{d.openPositions}</td>
                <td>{d.openVacancies}</td>
              </tr>
            ))}
            {deptRows.length === 0 && (
              <tr><td colSpan={6}>No department data yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}