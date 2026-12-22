import { query } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import { Employee } from "@/types/hrms";
import { fileTransferForm } from "./actions";

export default async function TransferFormPage() {
  await requireStaffPage();
  const employees = await query<Pick<Employee, "id" | "emp_id" | "name">>(
    "SELECT id, emp_id, name FROM employees WHERE status = 'active'"
  );

  return (
    <>
      <header className="top"><h1>Internal Transfer / Role Change</h1></header>
      <div className="card">
        <form action={fileTransferForm}>
          <label>Employee</label>
          <select name="employee_id" required>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>{e.emp_id} — {e.name}</option>
            ))}
          </select>
          <label>New org unit (optional)</label>
          <input name="new_org_unit" />
          <label>New title (optional)</label>
          <input name="new_title" />
          <label>Reason</label>
          <input name="reason" required />
          <label>Feedback</label>
          <textarea name="feedback" rows={3}></textarea>
          <button type="submit">Submit transfer request</button>
        </form>
      </div>
      <p style={{ color: "var(--text-dim)", fontSize: 13 }}>
        To convert a contract employee to full-time, use the "Convert to full-time"
        action on their row in the Employees directory (admin/HR only).
      </p>
    </>
  );
}