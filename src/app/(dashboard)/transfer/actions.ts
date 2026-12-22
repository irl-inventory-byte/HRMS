"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";

export async function fileTransferForm(formData: FormData) {
  await requireRole(["admin", "hr", "manager"], "Only admin, HR, or manager can file a transfer form.");

  await query(
    `INSERT INTO transfer_forms (employee_id, new_org_unit, new_title, new_manager_id, reason, feedback)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      formData.get("employee_id"),
      formData.get("new_org_unit") || null,
      formData.get("new_title") || null,
      formData.get("new_manager_id") || null,
      formData.get("reason"),
      formData.get("feedback") || null,
    ]
  );

  revalidatePath("/transfer");
}

export async function convertToFullTime(employeeId: string) {
  await requireRole(["admin", "hr"], "Only admin or HR can change employment type.");
  await query("UPDATE employees SET employment_type = 'full_time', contract_end = NULL WHERE id = $1", [employeeId]);

  revalidatePath("/transfer");
}
