import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { submitApplication } from "../(dashboard)/jobs/actions";
import ApplyForm from "./ApplyForm";

export default async function ApplyPage() {
  const { user, email } = await getCurrentUserAndRole();

  if (!user) {
    redirect("/login");
  }

  const supabase = createClient();
  const { data: openings } = await supabase
    .from("job_openings")
    .select("id, title")
    .eq("status", "open")
    .order("title");

  return (
    <div style={{ maxWidth: 480, margin: "60px auto", padding: "0 20px" }}>
      <h1 style={{ marginBottom: 8 }}>Job Application</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 24 }}>
        Signed in as {email}. Submit your application for an open position below.
      </p>

      <div className="card">
        <ApplyForm
          submitApplication={submitApplication}
          openings={openings ?? []}
          defaultEmail={email ?? ""}
        />
      </div>
    </div>
  );
}