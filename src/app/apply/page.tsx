import { query } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { submitApplication } from "../(dashboard)/jobs/actions";
import ApplyForm from "./ApplyForm";

export const dynamic = "force-dynamic";

// Public page: candidates can apply without signing in.
export default async function ApplyPage() {
  const { email } = await getCurrentUserAndRole();

  const openings = await query<{ id: string; title: string }>(
    "SELECT id, title FROM job_openings WHERE status = 'open' ORDER BY title"
  );

  return (
    <div style={{ maxWidth: 480, margin: "60px auto", padding: "0 20px" }}>
      <h1 style={{ marginBottom: 8 }}>Job Application</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 24 }}>
        {email ? `Signed in as ${email}. ` : ""}Submit your application for an open position below.
      </p>

      <div className="card">
        <ApplyForm
          submitApplication={submitApplication}
          openings={openings}
          defaultEmail={email ?? ""}
        />
      </div>
    </div>
  );
}
