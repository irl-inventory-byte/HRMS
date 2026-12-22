"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";
import { getSiteUrl } from "@/lib/site-url";

export async function raiseHiringRequest(formData: FormData) {
  const { email } = await requireRole(["admin", "hr", "manager"], "Only admin, HR, or manager can raise a hiring request.");

  const position_title = formData.get("position_title") as string;
  const vacancies = Number(formData.get("vacancies")) || 1;

  const me = await queryOne<{ employee_name: string; manager_name: string; manager_email: string }>(
    "SELECT employee_name, manager_name, manager_email FROM reporting_structure WHERE employee_email = $1",
    [(email ?? "").toLowerCase()]
  );

  if (!me?.manager_email) {
    throw new Error(
      "Could not find your reporting manager in the reporting structure. Ask admin/HR to add you to reporting_structure."
    );
  }

  const confirm_token = randomUUID();

  try {
    await query(
      `INSERT INTO hiring_requests (
         request_type, position_title, vacancies, requested_by_name, requested_by_email,
         approver_name, approver_email, manager_confirmed, confirm_token, status
       ) VALUES ('new', $1, $2, $3, $4, $5, $6, 'pending', $7, 'pending_manager')`,
      [position_title, vacancies, me.employee_name ?? email, email, me.manager_name, me.manager_email, confirm_token]
    );
  } catch (err) {
    throw new Error(`Failed to raise hiring request: ${err instanceof Error ? err.message : "unknown error"}`);
  }

  const SITE_URL = await getSiteUrl();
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
  const { role, email } = await requireRole(["admin", "hr", "manager"], "Only admin, HR, or manager can decide hiring requests.");

  const id = formData.get("id") as string;
  const decision = formData.get("decision") as "yes" | "no";

  const reqRow = await queryOne("SELECT * FROM hiring_requests WHERE id = $1", [id]);
  if (!reqRow) throw new Error("Could not find that hiring request.");

  if ((reqRow.approver_email ?? "").toLowerCase() !== (email ?? "").toLowerCase() && role !== "admin" && role !== "hr") {
    throw new Error("Only the assigned approver (or admin/HR) can decide this request.");
  }

  if (decision !== "yes" && decision !== "no") throw new Error("Invalid decision.");
  const newStatus = decision === "yes" ? "awaiting_hr" : "rejected";
  await query("UPDATE hiring_requests SET manager_confirmed = $1, status = $2 WHERE id = $3", [decision, newStatus, id]);

  if (decision === "yes") {
    const hrUsers = await query<{ email: string; full_name: string | null }>(
      "SELECT email, full_name FROM allowed_users WHERE role IN ('hr', 'admin')"
    );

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
    await query("UPDATE hiring_requests SET hr_notified = true WHERE id = $1", [id]);
  }

  revalidatePath("/hiring-requests");
}

export async function markHiringRequestFulfilled(formData: FormData) {
  await requireRole(["admin", "hr"], "Only admin or HR can mark a hiring request fulfilled.");
  const id = formData.get("id") as string;
  await query("UPDATE hiring_requests SET status = 'fulfilled' WHERE id = $1", [id]);
  revalidatePath("/hiring-requests");
}