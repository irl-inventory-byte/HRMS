"use server";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { requireRole, STAFF_ROLES } from "@/lib/current-user";

export async function submitInternalApplication(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const employee_id = formData.get("employee_id") as string;
  const job_opening_id = formData.get("job_opening_id") as string;

  // A repeat application by the same employee for the same position is auto-rejected.
  const existing = await queryOne(
    "SELECT id FROM internal_job_applications WHERE employee_id = $1 AND job_opening_id = $2 LIMIT 1",
    [employee_id, job_opening_id]
  );
  await query(
    "INSERT INTO internal_job_applications (employee_id, job_opening_id, status) VALUES ($1, $2, $3)",
    [employee_id, job_opening_id, existing ? "duplicate_rejected" : "pending"]
  );
  revalidatePath("/applications");
}

export async function updateInternalApplicationStatus(formData: FormData) {
  await requireRole(["admin", "hr"], "Only admin or HR can update application results.");

  const id = formData.get("id") as string;
  const status = formData.get("status") as string;

  await query("UPDATE internal_job_applications SET status = $1 WHERE id = $2", [status, id]);
  revalidatePath("/applications");
}
