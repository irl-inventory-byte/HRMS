"use client";

import { useMemo, useState, useTransition } from "react";
import { updateInterviewOutcome } from "./actions";

type Row = {
  id: string; candidate_name: string; candidate_email: string; candidate_phone: string | null;
  position: string; round: number; interview_date: string; interviewer: string;
  outcome: string; feedback: string | null; rejectionCount: number; source: string;
  cooldown?: { name: string; exit_date: string; daysLeft: number } | null;
};

const PAGE_SIZE = 25;

export default function InterviewsTable({ rows }: { rows: Row[] }) {
  const [query, setQuery] = useState("");
  const [outcome, setOutcome] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const todayStr = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (outcome !== "all" && r.outcome !== outcome) return false;
      if (sourceFilter !== "all" && r.source !== sourceFilter) return false;
      if (dateFilter && r.interview_date !== dateFilter) return false;
      if (q && !(r.candidate_name + " " + r.candidate_email + " " + r.position).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, outcome, sourceFilter, dateFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (!a.interview_date && !b.interview_date) return 0;
      if (!a.interview_date) return 1;
      if (!b.interview_date) return -1;
      return a.interview_date.localeCompare(b.interview_date);
    });
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [sorted, safePage]
  );

  function updateFilter(fn: () => void) {
    fn();
    setPage(1);
  }

  function openEdit(r: Row) {
    setEditing(r);
    setError(null);
  }

  function handleSave(fd: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateInterviewOutcome(fd);
        setEditing(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save interview.");
      }
    });
  }

  const inputStyle = { width: "100%" };

  return (
    <>
      <div style={{ display: "flex", gap: 12, margin: "16px 0", alignItems: "center", flexWrap: "wrap" }}>
        <input
          placeholder="Search candidate, position, email..."
          value={query}
          onChange={(e) => updateFilter(() => setQuery(e.target.value))}
          style={{ flex: 1, minWidth: 220 }}
        />
        <select value={outcome} onChange={(e) => updateFilter(() => setOutcome(e.target.value))}>
          <option value="all">All outcomes</option>
          <option value="pending">Pending</option>
          <option value="passed">Selected</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={sourceFilter} onChange={(e) => updateFilter(() => setSourceFilter(e.target.value))}>
          <option value="all">All sources</option>
          <option value="Job application">Job application</option>
          <option value="Walk-in">Walk-in</option>
          <option value="Referral">Referral</option>
          <option value="Naukri">Naukri</option>
        </select>
        <label style={{ margin: 0, fontSize: 13, whiteSpace: "nowrap" }}>Date</label>
        <input type="date" value={dateFilter} onChange={(e) => updateFilter(() => setDateFilter(e.target.value))} />
        {dateFilter && <button type="button" onClick={() => updateFilter(() => setDateFilter(""))}>Clear</button>}
        <span style={{ color: "var(--text-dim)", fontSize: 13, whiteSpace: "nowrap" }}>{sorted.length} of {rows.length} shown</span>
      </div>

      <div className="tablecard" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "5%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "6%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Candidate</th><th>Email</th><th>Position</th><th>Source</th><th>Interview Date</th>
              <th>Round</th><th>Interviewer</th><th>Outcome</th><th>History</th>
              <th>Feedback</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((r) => (
              <tr key={r.id}>
                <td style={{ wordBreak: "break-word" }}>
                  <strong>{r.candidate_name}</strong>
                  {r.cooldown && (
                    <span
                      className="badge"
                      title={`Exited ${r.cooldown.exit_date}`}
                      style={{ display: "inline-block", marginLeft: 6, color: "var(--crit)", fontSize: 10 }}
                    >
                      ⚠ cooldown {r.cooldown.daysLeft}d
                    </span>
                  )}
                </td>
                <td style={{ wordBreak: "break-word", fontSize: 12 }}>{r.candidate_email}</td>
                <td style={{ wordBreak: "break-word" }}>{r.position}</td>
                <td style={{ wordBreak: "break-word", fontSize: 12 }}>{r.source}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {r.interview_date ?? "—"}
                  {r.interview_date === todayStr && <span className="badge" style={{ marginLeft: 4, fontSize: 10 }}>Today</span>}
                </td>
                <td>{r.round}</td>
                <td style={{ wordBreak: "break-word" }}>{r.interviewer}</td>
                <td>
                  <span className="badge">
                    {r.outcome === "passed" ? "Selected" : r.outcome === "rejected" ? "Rejected" : "Pending"}
                  </span>
                </td>
                <td>
                  {r.rejectionCount >= 2 ? (
                    <span className="badge" style={{ color: "var(--crit)", background: "var(--crit-bg)", fontSize: 10 }}>
                      {r.rejectionCount} rej.
                    </span>
                  ) : "—"}
                </td>
                <td style={{ wordBreak: "break-word", fontSize: 12 }}>{r.feedback ?? "—"}</td>
                <td><button onClick={() => openEdit(r)}>Update</button></td>
              </tr>
            ))}
            {paginated.length === 0 && <tr><td colSpan={11}>No interview records match this filter.</td></tr>}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 4px", fontSize: 13, color: "var(--text-dim)" }}>
        <span>Page {safePage} of {totalPages} ({sorted.length} total)</span>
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
          <div className="card" style={{ width: 560, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
              <h3 style={{ margin: 0 }}>Update Interview Record</h3>
              <button type="button" onClick={() => setEditing(null)} style={{ background: "transparent", border: "none", fontSize: 18, cursor: "pointer", color: "var(--text-dim)" }}>×</button>
            </div>
            <p style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 4, marginBottom: 16 }}>
              Candidates are matched by email across interview rounds. If this candidate has an earlier rejection on file, you&apos;ll see a warning before saving.
            </p>

            <form action={handleSave}>
              <input type="hidden" name="id" value={editing.id} />

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label>Candidate name</label>
                  <input value={editing.candidate_name} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Candidate email</label>
                  <input value={editing.candidate_email} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Phone</label>
                  <input value={editing.candidate_phone ?? "—"} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Position</label>
                  <input value={editing.position} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Source</label>
                  <input value={editing.source} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Round</label>
                  <input name="round" type="number" min={1} defaultValue={editing.round} style={inputStyle} />
                </div>
                <div>
                  <label>Interview date</label>
                  <input name="interview_date" type="date" defaultValue={editing.interview_date} style={inputStyle} />
                </div>
                <div>
                  <label>Interviewer</label>
                  <input value={editing.interviewer} disabled style={inputStyle} />
                </div>
                <div>
                  <label>Prior rounds on file</label>
                  <input value={`${editing.rejectionCount} rejection(s) on file`} disabled style={inputStyle} />
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <label>Outcome</label>
                <select name="outcome" defaultValue={editing.outcome} style={inputStyle}>
                  <option value="pending">Pending</option>
                  <option value="passed">Selected</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div style={{ marginTop: 12 }}>
                <label>Feedback</label>
                <textarea name="feedback" rows={3} defaultValue={editing.feedback ?? ""} style={inputStyle}></textarea>
              </div>

              {editing.rejectionCount >= 2 && (
                <p style={{ color: "var(--crit)", fontSize: 13, marginTop: 10 }}>
                  ⚠ This candidate already has {editing.rejectionCount} prior rejection(s) on file.
                </p>
              )}
              {editing.cooldown && (
                <p style={{ color: "var(--crit)", fontSize: 13, marginTop: 10 }}>
                  ⚠ This candidate exited the company on {editing.cooldown.exit_date} and is not eligible to rejoin for {editing.cooldown.daysLeft} more day(s).
                </p>
              )}
              {error && <p style={{ color: "var(--crit)", fontSize: 13, marginTop: 10 }}>{error}</p>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button type="button" onClick={() => setEditing(null)} disabled={isPending}>Cancel</button>
                <button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Save changes"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}