import { query } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import { addAllowedUser, removeAllowedUser } from "./actions";
import AccessTable from "./AccessTable";

const ROLES = ["admin", "hr", "manager", "interviewer", "employee", "candidate"];

export default async function AccessControlPage() {
  const { role } = await requireStaffPage();

  if (role !== "admin") {
    return (
      <>
        <header className="top"><h1>Access Control</h1></header>
        <div className="card">
          Only admins can view or change access. If you believe this is a
          mistake, ask an existing admin to grant your account the admin role.
        </div>
      </>
    );
  }

  const [profiles, pending] = await Promise.all([
    query<{ id: string; email: string; role: string }>("SELECT id, email, role FROM profiles ORDER BY email"),
    query<{ email: string; full_name: string; role: string }>("SELECT email, full_name, role FROM allowed_users ORDER BY email"),
  ]);

  return (
    <>
      <header className="top" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Access Control</h1>
        <details style={{ position: "relative" }}>
          <summary style={{
            listStyle: "none", cursor: "pointer",
            background: "linear-gradient(135deg, var(--accent-mid), var(--accent))",
            color: "#fff", border: "1px solid var(--accent)", borderRadius: 7,
            padding: "8px 14px", fontSize: 13, fontWeight: 600, display: "inline-block",
          }}>
            + Add user
          </summary>
          <div className="card" style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", width: 320, zIndex: 10 }}>
            <form action={addAllowedUser}>
              <label>Full name</label>
              <input name="full_name" required />
              <label>Email</label>
              <input name="email" type="email" required />
              <label>Role</label>
              <select name="role" defaultValue="employee">
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <button type="submit">Add user</button>
            </form>
          </div>
        </details>
      </header>

      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 16 }}>
        Every account&apos;s view and edit rights are decided by the role set here —{" "}
        <strong>Admin</strong> sees and edits everything,{" "}
        <strong>HR</strong> handles people/hiring but not Leave approvals,{" "}
        <strong>Manager</strong> only sees Dashboard + Leave,{" "}
        <strong>Interviewer</strong> only sees Dashboard + Walk-in + Interviews, and{" "}
        <strong>Employee</strong> only sees the Dashboard. Changing a role here takes effect on
        their next page load, and the server enforces it even if someone tampers with the browser.
      </p>

      <div className="tablecard" style={{ marginBottom: 24 }}>
        <h3 style={{ padding: "0 0 12px" }}>Pending access (not yet signed in)</h3>
        <table style={{ textAlign: "center" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "center" }}>Name</th>
              <th style={{ textAlign: "center" }}>Email</th>
              <th style={{ textAlign: "center" }}>Role</th>
              <th style={{ textAlign: "center" }}></th>
            </tr>
          </thead>
          <tbody>
            {(pending ?? []).map((p) => (
              <tr key={p.email}>
                <td>{p.full_name}</td>
                <td>{p.email}</td>
                <td><span className="badge">{p.role}</span></td>
                <td>
                  <form action={removeAllowedUser} style={{ margin: 0 }}>
                    <input type="hidden" name="email" value={p.email} />
                    <button type="submit">Revoke</button>
                  </form>
                </td>
              </tr>
            ))}
            {(!pending || pending.length === 0) && <tr><td colSpan={4}>No pending invites.</td></tr>}
          </tbody>
        </table>
      </div>

      <h3 style={{ padding: "0 0 4px" }}>Active accounts</h3>
      <AccessTable profiles={profiles ?? []} />
    </>
  );
}