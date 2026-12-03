"use server";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";

const SITE_URL = "https://hrms-nine-pied.vercel.app";

export async function fileExitForm(formData: FormData) {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr", "manager"].includes(role ?? "")) {
    throw new Error("Only admin, HR, or manager can file an offboarding form.");
  }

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

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: filerProfile } = await supabase
    .from("profiles")
    .select("employee_id")
    .eq("id", user?.id)
    .single();

  const { data: employeeRow } = await supabase
    .from("employees")
    .select("title")
    .eq("id", employee_id)
    .maybeSingle();

  await supabase.from("exit_forms").insert({
    employee_id,
    filed_by_manager_id: filerProfile?.employee_id ?? employee_id,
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
  });

  // Auto-raise a replacement hiring request, routed to the departing
  // employee's reporting manager for approval, if we can identify them.
  if (employee_official_email && employee_official_email.toLowerCase() !== "n/a") {
    const { data: repRow } = await supabase
      .from("reporting_structure")
      .select("manager_name, manager_email")
      .eq("employee_email", employee_official_email.toLowerCase())
      .maybeSingle();

    if (repRow?.manager_email) {
      const confirm_token = randomUUID();
      await supabase.from("hiring_requests").insert({
        request_type: "replacement",
        position_title: employeeRow?.title ?? "Replacement role",
        vacancies: 1,
        requested_by_name: "HR (auto-generated on offboarding)",
        requested_by_email: null,
        replaced_employee_name: employee_full_name_entered,
        replaced_employee_email: employee_official_email,
        approver_name: repRow.manager_name,
        approver_email: repRow.manager_email,
        manager_confirmed: "pending",
        confirm_token,
        status: "pending_manager",
      });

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