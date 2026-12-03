"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";

const SITE_URL = "https://hrms-nine-pied.vercel.app";

export async function raiseHiringRequest(formData: FormData) {
  const { role, email } = await getCurrentUserAndRole();
  if (!["admin", "hr", "manager"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or manager can raise a hiring request.");
  }

  const position_title = formData.get("position_title") as string;
  const vacancies = Number(formData.get("vacancies")) || 1;

  const supabase = createClient();

  const { data: me } = await supabase
    .from("reporting_structure")
    .select("employee_name, manager_name, manager_email")
    .eq("employee_email", (email ?? "").toLowerCase())
    .maybeSingle();

  if (!me?.manager_email) {
    throw new Error(
      "Could not find your reporting manager in the reporting structure. Ask admin/HR to add you to reporting_structure."
    );
  }

  const confirm_token = randomUUID();

  const { error } = await supabase.from("hiring_requests").insert({
    request_type: "new",
    position_title,
    vacancies,
    requested_by_name: me.employee_name ?? email,
    requested_by_email: email,
    approver_name: me.manager_name,
    approver_email: me.manager_email,
    manager_confirmed: "pending",
    confirm_token,
    status: "pending_manager",
  });
  if (error) throw new Error(`Failed to raise hiring request: ${error.message}`);

  const yesUrl = `${SITE_URL}/api/hiring-confirm?token=${confirm_token}&decision=yes`;
  const noUrl = `${SITE_URL}/api/hiring-confirm?token=${confirm_token}&decision=no`;

  await sendEmail({
    to: me.manager_email,
    subject: `Hiring request needs your approval — ${position_title}`,
    html: `
      <p>Hi ${me.manager_name ?? ""},</p>
      <p><strong>${me.employee_name ?? email}</strong> has raised a hiring request for
      <strong>${vacancies}</strong> opening(s) of <strong>${position_title}</strong>.</p>
      <p>
        <a href="${yesUrl}" style="background:#2952EF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;margin-right:10px;">Approve</a>
        <a href="${noUrl}" style="background:#999;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Reject</a>
      </p>
      <p style="color:#888;font-size:12px;">You can also approve/reject this from the Interviewer Dashboard in HRMS.</p>
    `,
  });

  revalidatePath("/hiring-requests");
}

export async function decideHiringRequest(formData: FormData) {
  const { role, email } = await getCurrentUserAndRole();
  if (!["admin", "hr", "manager"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or manager can decide hiring requests.");
  }

  const id = formData.get("id") as string;
  const decision = formData.get("decision") as "yes" | "no";

  const supabase = createClient();
  const { data: reqRow, error: fetchErr } = await supabase
    .from("hiring_requests")
    .select("*")
    .eq("id", id)
    .single();
  if (fetchErr || !reqRow) throw new Error("Could not find that hiring request.");

  if ((reqRow.approver_email ?? "").toLowerCase() !== (email ?? "").toLowerCase() && role !== "admin" && role !== "hr") {
    throw new Error("Only the assigned approver (or admin/HR) can decide this request.");
  }

  const newStatus = decision === "yes" ? "awaiting_hr" : "rejected";
  const { error } = await supabase
    .from("hiring_requests")
    .update({ manager_confirmed: decision, status: newStatus })
    .eq("id", id);
  if (error) throw new Error(`Failed to update request: ${error.message}`);

  if (decision === "yes") {
    const { data: hrUsers } = await supabase
      .from("allowed_users")
      .select("email, full_name")
      .in("role", ["hr", "admin"]);

    for (const hrUser of hrUsers ?? []) {
      await sendEmail({
        to: hrUser.email,
        subject: `Hiring request approved — ${reqRow.position_title}`,
        html: `
          <p>Hi ${hrUser.full_name ?? ""},</p>
          <p>A hiring request for <strong>${reqRow.vacancies}</strong> opening(s) of
          <strong>${reqRow.position_title}</strong> (${reqRow.request_type === "replacement" ? "replacement" : "new opening"})
          has been approved by <strong>${reqRow.approver_name ?? reqRow.approver_email}</strong> and is ready to action.</p>
        `,
      });
    }
    await supabase.from("hiring_requests").update({ hr_notified: true }).eq("id", id);
  }

  revalidatePath("/hiring-requests");
}

export async function markHiringRequestFulfilled(formData: FormData) {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr"].includes(role ?? "")) {
    throw new Error("Only admin or HR can mark a hiring request fulfilled.");
  }
  const id = formData.get("id") as string;
  const supabase = createClient();
  const { error } = await supabase.from("hiring_requests").update({ status: "fulfilled" }).eq("id", id);
  if (error) throw new Error(`Failed to update request: ${error.message}`);
  revalidatePath("/hiring-requests");
}