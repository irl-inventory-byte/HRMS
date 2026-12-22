"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { requireRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";
import { getSiteUrl } from "@/lib/site-url";

export async function fileExitForm(formData: FormData) {
  const { user } = await requireRole(["admin", "hr", "manager"], "Only admin, HR, or manager can file an offboarding form.");

  const employee_id = formData.get("employee_id") as string;
  const employee_full_name_entered = formData.get("employee_full_name_entered") as string;
  const employee_id_entered = formData.get("employee_id_entered") as string;
  const employee_official_email = formData.get("employee_official_email") as string;
  const reporting_manager_name = formData.get("reporting_manager_name") as string;
  const exit_reason = formData.get("exit_reason") as string;
  const last_working_day = formData.get("last_working_day") as string;
  const delete_gmail_on_lwd = formData.get("delete_gmail_on_lwd") as string;
  const laptop_return_location = formData.get("laptop_return_location") as string;
  const laptop_serial_number = formData.get("laptop_serial_number") as string;
  const has_company_sim = formData.get("has_company_sim") as string;
  const company_sim_mobile_number = formData.get("company_sim_mobile_number") as string;
  const notes = formData.get("notes") as string;

  const filerProfile = await queryOne<{ employee_id: string | null }>(
    "SELECT employee_id FROM profiles WHERE id = $1",
    [user.id]
  );

  const employeeRow = await queryOne<{ title: string }>("SELECT title FROM employees WHERE id = $1", [employee_id]);

  await query(
    `INSERT INTO exit_forms (
       employee_id, filed_by_manager_id, employee_full_name_entered, employee_id_entered,
       employee_official_email, reporting_manager_name, exit_reason, last_working_day,
       delete_gmail_on_lwd, laptop_return_location, laptop_serial_number, has_company_sim,
       company_sim_mobile_number, notes
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      employee_id,
      filerProfile?.employee_id ?? employee_id,
      employee_full_name_entered,
      employee_id_entered,
      employee_official_email,
      reporting_manager_name,
      exit_reason,
      last_working_day,
      delete_gmail_on_lwd,
      laptop_return_location,
      laptop_serial_number,
      has_company_sim,
      company_sim_mobile_number,
      notes,
    ]
  );

  // Auto-raise a replacement hiring request, routed to the departing
  // employee's reporting manager for approval, if we can identify them.
  if (employee_official_email && employee_official_email.toLowerCase() !== "n/a") {
    const repRow = await queryOne<{ manager_name: string; manager_email: string }>(
      "SELECT manager_name, manager_email FROM reporting_structure WHERE employee_email = $1",
      [employee_official_email.toLowerCase()]
    );

    if (repRow?.manager_email) {
      const confirm_token = randomUUID();
      await query(
        `INSERT INTO hiring_requests (
           request_type, position_title, vacancies, requested_by_name, requested_by_email,
           replaced_employee_name, replaced_employee_email, approver_name, approver_email,
           manager_confirmed, confirm_token, status
         ) VALUES ('replacement', $1, 1, 'HR (auto-generated on offboarding)', NULL, $2, $3, $4, $5, 'pending', $6, 'pending_manager')`,
        [
          employeeRow?.title ?? "Replacement role",
          employee_full_name_entered,
          employee_official_email,
          repRow.manager_name,
          repRow.manager_email,
          confirm_token,
        ]
      );

      const SITE_URL = await getSiteUrl();
      const yesUrl = `${SITE_URL}/api/hiring-confirm?token=${confirm_token}&decision=yes`;
      const noUrl = `${SITE_URL}/api/hiring-confirm?token=${confirm_token}&decision=no`;

      await sendEmail({
        to: repRow.manager_email,
        subject: `Replacement hiring request — ${employee_full_name_entered}`,
        html: `
          <p>Hi ${repRow.manager_name ?? ""},</p>
          <p><strong>${employee_full_name_entered}</strong> has been offboarded (last working day ${last_working_day}).
          Do you need a replacement hire for this role?</p>
          <p>
            <a href="${yesUrl}" style="background:#2952EF;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;margin-right:10px;">Yes, raise it</a>
            <a href="${noUrl}" style="background:#999;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">No replacement needed</a>
          </p>
          <p style="color:#888;font-size:12px;">You can also respond from the Interviewer Dashboard in HRMS.</p>
        `,
      });
    }
  }

  revalidatePath("/exit");
  revalidatePath("/hiring-requests");
}