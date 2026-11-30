"use client";

import { useState, useTransition } from "react";
import { updateDailyInterview } from "./actions";

type Row = {
  id: string; candidate_name: string; candidate_email: string;
  position: string; round: number; interviewer: string;
  outcome: string; feedback: string | null;
};

export default function DailyInterviewTable({ rows }: { rows: Row[] }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(fd: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateDailyInterview(fd);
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
              <th>Candidate</th><th>Email</th><th>Position</th><th>Round</th>
              <th>Interviewer</th><th>Outcome</th><th>Feedback</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.candidate_name}</strong></td>
                <td>{r.candidate_email}</td>
                <td>{r.position}</td>
                <td>Round {r.round}</td>
                <td>{r.interviewer}</td>
                <td>
                  <span className="badge">
                    {r.outcome === "passed" ? "Selected" : r.outcome === "rejected" ? "Rejected" : "Pending"}
                  </span>
                </td>
                <td>{r.feedback ?? "—"}</td>
                <td><button onClick={() => { setEditing(r); setError(null); }}>Update</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8}>No interviews logged for today yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }} onClick={() => !isPending && setEditing(null)}>
          <div className="card" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Update — {editing.candidate_name}</h3>
            <form action={handleSave}>
              <input type="hidden" name="id" value={editing.id} />
              <label>Interviewer</label>
              <input name="interviewer_name" defaultValue={editing.interviewer === "—" ? "" : editing.interviewer} placeholder="Interviewer name" />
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