import { query } from "@/lib/db";
import { requireStaffPage } from "@/lib/current-user";
import { addPerson } from "./actions";
import PeopleTable from "./PeopleTable";

export default async function PeoplePage() {
  // The People page is listed under Administration (admins only); HR can also manage it.
  const current = await requireStaffPage();
  if (current.realRole !== "admin" && current.role !== "hr") {
    return (
      <>
        <header className="top"><h1>People</h1></header>
        <div className="card">Only admins and HR can view the people registry.</div>
      </>
    );
  }
  const people = await query("SELECT * FROM people ORDER BY full_name");

  return (
    <>
      <header className="top"><h1>People</h1></header>
      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 4 }}>
        A lighter-weight person registry — for assigning things to people across hubs/cities, separate from full employee records.
      </p>
      <p style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 16 }}>
        {(people ?? []).length} people. Email is required when adding a person; mobile number is optional.
        Use their Google login email to link their account. Deactivate instead of deleting so history stays intact.
      </p>

      <PeopleTable people={people ?? []} />

      <div className="card" style={{ marginTop: 24 }}>
        <h4>Add person</h4>
        <form action={addPerson} style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div><label>Full name</label><input name="full_name" required /></div>
          <div>
            <label>Role</label>
            <select name="role">
              <option value="admin">Admin</option>
              <option value="hr">HR</option>
              <option value="manager">Manager</option>
              <option value="interviewer">Interviewer</option>
              <option value="employee">Employee</option>
            </select>
          </div>
          <div><label>City</label><input name="city" /></div>
          <div><label>Email (required)</label><input name="email" type="email" required /></div>
          <div><label>Mobile</label><input name="mobile" /></div>
          <button type="submit">Add person</button>
        </form>
      </div>
    </>
  );
}