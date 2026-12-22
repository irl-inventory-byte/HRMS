import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
import CheckInForm from "./CheckInForm";

export default async function CheckInPage() {
  const openings = await query<{ id: string; title: string }>(
    "SELECT id, title FROM job_openings WHERE status = 'open' ORDER BY title"
  );

  return (
    <div style={{ maxWidth: 420, margin: "60px auto", padding: "0 20px" }}>
      <h1>Walk-in Interview Check-In</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 20 }}>
        Please fill this out and a member of our team will call you shortly.
      </p>
      <CheckInForm openings={openings ?? []} />
    </div>
  );
}