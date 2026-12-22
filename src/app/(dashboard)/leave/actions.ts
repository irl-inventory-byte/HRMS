"use server";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole, STAFF_ROLES } from "@/lib/current-user";

function diffDays(from: string, to: string) {
  const a = new Date(from);
  const b = new Date(to);
  const days = Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return days > 0 ? days : 1;
}

export async function applyLeave(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const employee_id = formData.get("employee_id") as string;
  const leave_type = formData.get("leave_type") as string;
  const from_date = formData.get("from_date") as string;
  const to_date = formData.get("to_date") as string;
  const reason = formData.get("reason") as string;
  const days = diffDays(from_date, to_date);

  await query(
    `INSERT INTO leave_requests (employee_id, leave_type, from_date, to_date, days, reason, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending')`,
    [employee_id, leave_type, from_date, to_date, days, reason]
  );

  revalidatePath("/leave");
}

export async function updateLeaveStatus(formData: FormData) {
  await requireRole(["admin", "hr", "manager"], "Only admin, HR, or manager can approve/reject leave.");

  const id = formData.get("id") as string;
  const status = formData.get("status") as string;

  await query("UPDATE leave_requests SET status = $1 WHERE id = $2", [status, id]);

  revalidatePath("/leave");
}