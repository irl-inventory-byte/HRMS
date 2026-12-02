"use client";

import { useMemo, useState, useTransition } from "react";
import { updateAssignedInterview } from "./actions";

type Row = {
  id: string;
  candidate_name: string;
  candidate_email: string;
  position: string;
  round: number;
  interview_date: string | null;
  outcome: string;
  feedback: string | null;
};

const PAGE_SIZE = 25;

export default function MyInterviewsTable({ rows, managerName }: { rows: Row[]; managerName: string }) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const todayStr = new Date().toISOString().slice(0, 10);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [rows, safePage]
  );

  function handleSave(fd: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateAssignedInterview(fd);
        setEditing(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save.");
      }
    });
  }

  return (
    <>
      <div className="tablecard">
        <table>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Role</th>
              <th>Round</th>
              <th>Date</th>
              <th>Outcome</th>
              <th>Feedback</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.candidate_name}</strong></td>
                <td>{r.position}</td>
                <td>Round {r.round}</td>
                <td>{r.interview_date ?? "—"}</td>
                <td>
                  <span className="badge">
                    {r.outcome === "passed" ? "Selected" : r.outcome === "rejected" ? "Rejected" : "Pending"}
                  </span>
                </td>
                <td>{r.feedback ?? "—"}</td>
                <td><button onClick={() => { setEditing(r); setError(null); }}>Update</button></td>
              </tr>
            ))}
            {paginated.length === 0 && <tr><td colSpan={7}>No interviews assigned to you yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 4px", fontSize: 13, color: "var(--text-dim)" }}>
        <span>Page {safePage} of {totalPages} ({rows.length} total)</span>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>Prev</button>
          <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>Next</button>
        </div>
      </div>

      {editing && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
          onClick={() => !isPending && setEditing(null)}
        >
          <div className="card" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Log interview</h3>
            <form action={handleSave}>
              <input type="hidden" name="id" value={editing.id} />

              <label>Applicant name</label>
              <input value={editing.candidate_name} disabled />

              <label>Role</label>
              <input value={editing.position} disabled />

              <label>Interviewer</label>
              <input value={managerName} disabled />

              <label>Round</label>
              <input value={`Round ${editing.round}`} disabled />

              <label>Interview date</label>
              <input
                name="interview_date"
                type="date"
                defaultValue={editing.interview_date || todayStr}
                required
              />

              <label>Outcome</label>
              <select name="outcome" defaultValue={editing.outcome}>
                <option value="pending">Pending</option>
                <option value="passed">Selected</option>
                <option value="rejected">Rejected</option>
              </select>

              <label>Feedback</label>
              <textarea name="feedback" rows={3} defaultValue={editing.feedback ?? ""}></textarea>

              {error && <p style={{ color: "var(--crit)", fontSize: 13, marginTop: 8 }}>{error}</p>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                <button type="button" onClick={() => setEditing(null)} disabled={isPending}>Close</button>
                <button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Save"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}