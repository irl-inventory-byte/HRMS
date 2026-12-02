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
  cooldown: unknown;
};

const PAGE_SIZE = 25;

export default function WalkInQueueTable({
  rows,
  advanceQueue,
}: {
  rows: Row[];
  advanceQueue: (id: string, status: "in_progress" | "done") => Promise<void>;
}) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [rows, safePage]
  );

  return (
    <>
      <div className="tablecard" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "15%" }} />
            <col style={{ width: "21%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "11%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Position</th>
              <th>Source</th>
              <th>Status</th>
              <th>Prior history</th>
              <th>Exit cooldown</th>
              <th>Added</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((row) => (
              <tr key={row.id}>
                <td style={{ wordBreak: "break-word" }}>{row.name}</td>
                <td style={{ wordBreak: "break-word", fontSize: 12 }}>{row.email}</td>
                <td style={{ wordBreak: "break-word" }}>{row.position_applied}</td>
                <td style={{ wordBreak: "break-word" }}>{row.source ?? "—"}</td>
                <td><span className="badge">{row.queue_status}</span></td>
                <td style={{ wordBreak: "break-word" }}>{row.priorHistory}</td>
                <td>{String(row.cooldown ?? "—")}</td>
                <td style={{ whiteSpace: "nowrap" }}>{row.created_at ? row.created_at.slice(0, 10) : "—"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <form action={advanceQueue.bind(null, row.id, "in_progress")}>
                      <button type="submit">Start</button>
                    </form>
                    <form action={advanceQueue.bind(null, row.id, "done")}>
                      <button type="submit">Done</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {paginated.length === 0 && <tr><td colSpan={9}>Queue is empty.</td></tr>}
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
    </>
  );
}