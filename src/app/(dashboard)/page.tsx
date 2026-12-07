import { createClient } from "@/lib/supabase/server";
import { CHECKLIST_ITEMS } from "./onboarding/checklistItems";

export default async function DashboardPage() {
  const supabase = createClient();

  const [
    { data: employees },
    { data: jobOpenings },
    { data: leaveRequests },
    { data: applications },
    { data: interviews },
    { data: onboardingEntries },
  ] = await Promise.all([
    supabase.from("employees").select("id, name, status, org_unit, created_at"),
    supabase.from("job_openings").select("org_unit, vacancies, status"),
    supabase.from("leave_requests").select("id, employee_id, leave_type, status, created_at"),
    supabase.from("job_applications").select("id, candidate_name, status, created_at"),
    supabase.from("interview_entries").select("id, candidate_email, outcome, round, created_at"),
    supabase.from("onboarding_entries").select("id, name, created_at, *"),
  ]);

  const employeeMap = new Map((employees ?? []).map((e) => [e.id, e]));

  // ---- Tiles ----
  const totalHeadcount = (employees ?? []).filter((e) => e.status !== "exited").length;

  const openJobs = (jobOpenings ?? []).filter((j) => j.status === "open");
  const openPositions = openJobs.length;
  const openVacancies = openJobs.reduce((sum, j) => sum + (j.vacancies ?? 1), 0);

  const noticePeriod = (employees ?? []).filter((e) => e.status === "notice_period").length;

  const pendingLeave = (leaveRequests ?? []).filter((r) => r.status === "pending").length;
  const newApplications = (applications ?? []).filter((a) => a.status === "new").length;
  const pendingInterviews = (interviews ?? []).filter((i) => i.outcome === "pending").length;
  const incompleteOnboarding = (onboardingEntries ?? []).filter(
    (o) => !CHECKLIST_ITEMS.every((item) => o[item.key] === true)
  ).length;
  const needsAttention = pendingLeave + newApplications + pendingInterviews + incompleteOnboarding;

  // ---- Headcount by org unit ----
  const deptMap = new Map<string, number>();
  for (const e of employees ?? []) {
    if (e.status === "exited") continue;
    const key = e.org_unit || "Unassigned";
    deptMap.set(key, (deptMap.get(key) ?? 0) + 1);
  }
  const deptRows = Array.from(deptMap.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count);
  const maxDeptCount = Math.max(1, ...deptRows.map((d) => d.count));

  // ---- Recent activity ----
  type Activity = { id: string; text: string; created_at: string };
  const activity: Activity[] = [];

  for (const r of leaveRequests ?? []) {
    const empName = employeeMap.get(r.employee_id)?.name ?? "Someone";
    activity.push({
      id: `leave-${r.id}`,
      text: `${empName} requested ${r.leave_type} leave`,
      created_at: r.created_at,
    });
  }
  for (const a of applications ?? []) {
    activity.push({
      id: `app-${a.id}`,
      text: `${a.candidate_name} applied for a role`,
      created_at: a.created_at,
    });
  }
  for (const i of interviews ?? []) {
    activity.push({
      id: `int-${i.id}`,
      text: `Interview (round ${i.round}) logged for ${i.candidate_email}`,
      created_at: i.created_at,
    });
  }
  for (const o of onboardingEntries ?? []) {
    activity.push({
      id: `ob-${o.id}`,
      text: `${o.name} added to onboarding`,
      created_at: o.created_at,
    });
  }

  const recentActivity = activity
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 6);

  return (
    <>
      <header className="top">
        <h1>Dashboard</h1>
        <p style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 4 }}>
          A quick read on headcount, hiring activity and what changed recently.
        </p>
      </header>

      <div className="tiles" style={{ marginTop: 16 }}>
        <div className="tile" style={{ borderTop: "2px solid #1D9E75" }}>
          <div className="tile-value">{totalHeadcount}</div>
          <div className="tile-label">Total headcount</div>
        </div>
        <div className="tile" style={{ borderTop: "2px solid #1D9E75" }}>
          <div className="tile-value">{openPositions}</div>
          <div className="tile-label">Open positions ({openVacancies} vacancies)</div>
        </div>
        <div className="tile" style={{ borderTop: "2px solid #EF9F27" }}>
          <div className="tile-value">{noticePeriod}</div>
          <div className="tile-label">In notice period</div>
        </div>
        <div className="tile">
          <div className="tile-value">{needsAttention}</div>
          <div className="tile-label">Needs attention (leave, applications, interviews, onboarding)</div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.4fr 1fr",
          gap: 16,
          marginTop: 20,
          alignItems: "start",
        }}
      >
        <div className="card">
          <h3 style={{ padding: "0 0 12px" }}>Headcount by org unit</h3>
          {deptRows.length === 0 && (
            <p style={{ color: "var(--text-dim)", fontSize: 13 }}>No department data yet.</p>
          )}
          {deptRows.map((d) => (
            <div key={d.department} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <div style={{ width: 140, fontSize: 13, color: "var(--text-dim)", flexShrink: 0 }}>
                {d.department}
              </div>
              <div style={{ flex: 1, background: "var(--border, #333)", borderRadius: 4, height: 8, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${(d.count / maxDeptCount) * 100}%`,
                    background: "#1D9E75",
                    height: "100%",
                    borderRadius: 4,
                  }}
                />
              </div>
              <div style={{ width: 24, textAlign: "right", fontSize: 13, fontWeight: 600 }}>{d.count}</div>
            </div>
          ))}
        </div>

        <div className="card">
          <h3 style={{ padding: "0 0 12px" }}>Recent activity</h3>
          {recentActivity.length === 0 && (
            <p style={{ color: "var(--text-dim)", fontSize: 13 }}>No activity yet this session.</p>
          )}
          {recentActivity.map((a) => (
            <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 10, fontSize: 13 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#1D9E75", marginTop: 6, flexShrink: 0 }} />
              <span>{a.text}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}