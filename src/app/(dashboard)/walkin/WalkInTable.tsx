"use client";

import { useMemo, useState } from "react";

type Row = {
  id: string;
  name: string;
  email: string;
  position_applied: string;
  source: string | null;
  queue_status: string;
  created_at: string;
  priorHistory: string;
  cooldown: { name: string; exit_date: string; daysLeft: number } | null;
};

export default function WalkInTable({
  rows,
  advanceQueue,
}: {
  rows: Row[];
  advanceQueue: (id: string, status: "in_progress" | "done") => Promise<void>;
}) {
  const [dateFilter, setDateFilter] = useState("");

  const todayStr = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    if (!dateFilter) return rows;
    return rows.filter((r) => (r.created_at ?? "").slice(0, 10) === dateFilter);
  }, [rows, dateFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const aToday = (a.created_at ?? "").slice(0, 10) === todayStr;
      const bToday = (b.created_at ?? "").slice(0, 10) === todayStr;
      if (aToday && !bToday) return -1;
      if (!aToday && bToday) return 1;
      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    });
  }, [filtered, todayStr]);

  return (
    <div className="tablecard">
      <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 16px" }}>
        <label style={{ margin: 0, fontSize: 13 }}>Filter by date</label>
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        {dateFilter && (
          <button type="button" onClick={() => setDateFilter("")}>Clear</button>
        )}
        <span style={{ color: "var(--text-dim)", fontSize: 13, whiteSpace: "nowrap" }}>
          {sorted.length} of {rows.length} shown
        </span>
      </div>

      <table>
        <thead>
          <tr>
            <th>Date</th><th>Name</th><th>Position</th><th>Source</th>
            <th>Status</th><th>Prior history</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => (
            <tr key={c.id}>
              <td>
                {(c.created_at ?? "").slice(0, 10) || "—"}
                {(c.created_at ?? "").slice(0, 10) === todayStr && (
                  <span className="badge" style={{ marginLeft: 6 }}>Today</span>
                )}
              </td>
              <td>
                {c.name}
                {c.cooldown && (
                  <div style={{ color: "var(--crit)", fontSize: 11, marginTop: 2 }}>
                    ⚠ Exited {c.cooldown.exit_date} — not eligible for {c.cooldown.daysLeft}d
                  </div>
                )}
              </td>
              <td>{c.position_applied}</td>
              <td>{c.source ?? "—"}</td>
              <td><span className="badge">{c.queue_status}</span></td>
              <td>{c.priorHistory}</td>
              <td>
                <form action={advanceQueue.bind(null, c.id, "in_progress")} style={{ display: "inline" }}>
                  <button type="submit">Start</button>
                </form>{" "}
                <form action={advanceQueue.bind(null, c.id, "done")} style={{ display: "inline" }}>
                  <button type="submit">Done</button>
                </form>
              </td>
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr><td colSpan={7}>No candidates match this filter.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}