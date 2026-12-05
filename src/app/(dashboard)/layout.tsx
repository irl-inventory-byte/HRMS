import Nav from "@/components/Nav";
import { getCurrentUserAndRole } from "@/lib/current-user";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { email, role, realRole, isViewingAs } = await getCurrentUserAndRole();

  return (
    <div className="shell">
      <Nav email={email} role={role} realRole={realRole} isViewingAs={isViewingAs} />
      <main className="main">
        {isViewingAs && (
          <div
            style={{
              background: "#3a2f00",
              color: "#ffd166",
              padding: "8px 16px",
              fontSize: 13,
              borderBottom: "1px solid #5a4a00",
            }}
          >
            Viewing as <strong>{role}</strong> — your real role is still Admin.
          </div>
        )}
        <div className="wrap">{children}</div>
      </main>
    </div>
  );
}