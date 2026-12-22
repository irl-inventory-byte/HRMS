"use server";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/current-user";

export async function addEmployee(formData: FormData) {
  await requireRole(["admin", "hr", "manager"], "Only admins, HR, or managers can add employees.");

  const emp_id = formData.get("emp_id") as string;
  const name = formData.get("name") as string;
  const title = formData.get("title") as string;
  const manager = formData.get("manager") as string;
  const joining_date = formData.get("joining_date") as string;
  const status = (formData.get("status") as string) || "active";
  const contract_end = (formData.get("contract_end") as string) || null;
  const exit_reason = (formData.get("exit_reason") as string) || null;
  const office_email = (formData.get("office_email") as string) || null;
  const personal_email = (formData.get("personal_email") as string) || null;
  const phone = (formData.get("phone") as string) || null;

  try {
    await query(
      `INSERT INTO employees (emp_id, name, title, manager, joining_date, status, contract_end, exit_reason, office_email, personal_email, phone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [emp_id, name, title, manager, joining_date, status, contract_end, exit_reason, office_email, personal_email, phone]
    );
  } catch (error) {
    throw new Error(`Failed to save employee: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  revalidatePath("/employees");
}