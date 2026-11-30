"use client";

import { useRef, useState, useTransition } from "react";

type Application = {
  id: string;
  candidate_name: string;
  candidate_email: string;
  position?: string;
};

type WalkIn = {
  id: string;
  name: string;
  email: string;
  position_applied: string;
  source?: string;
};

type HistoryCandidate = {
  email: string;
  name: string;
  position: string;
  source?: string;
};

export default function LogInterviewForm({
  recordInterview,
  applications,
  walkins,
  history = [],
}: {
  recordInterview: (formData: FormData) => Promise<void>;
  applications: Application[];
  walkins: WalkIn[];
  history?: HistoryCandidate[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [role, setRole] = useState("");
  const [source, setSource] = useState("");
  const [interviewDate, setInterviewDate] = useState(todayStr);

  const hasOptions = applications.length > 0 || walkins.length > 0 || history.length > 0;

  function handleClose() {
    setOpen(false);
    setError(null);
    setRole("");
    setSource("");
    setInterviewDate(todayStr);
    formRef.current?.reset();
  }

  function handleCandidateChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const opt = e.target.selectedOptions[0];
    if (!opt) return;
    const position = opt.dataset.position || "";
    const optSource = opt.dataset.source || "";
    setRole(position);
    setSource(optSource);
    // Always keep interview date defaulted to today unless the user has changed it manually.
    if (!interviewDate) setInterviewDate(todayStr);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      try {
        await recordInterview(formData);
        handleClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save interview.");
      }
    });
  }

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          listStyle: "none", cursor: "pointer",
          background: "linear-gradient(135deg, var(--accent-mid), var(--accent))",
          color: "#fff", border: "1px solid var(--accent)", borderRadius: 7,
          padding: "10px 16px", fontSize: 13, fontWeight: 600, display: "inline-block",
        }}
      >
        + Log interview
      </button>

      {open && (
        <div className="card" style={{
          position: "absolute", right: 0, top: "calc(100% + 8px)", width: 340, zIndex: 10,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <strong style={{ fontSize: 14 }}>Log interview</strong>
            <button
              type="button"
              onClick={handleClose}
              style={{
                background: "transparent", border: "1px solid var(--border, #444)",
                color: "var(--text-dim)", borderRadius: 6, padding: "4px 10px", fontSize: 12, cursor: "pointer",
              }}
            >
              ← Back
            </button>
          </div>

          <form ref={formRef} onSubmit={handleSubmit}>
            <label>Application</label>
            <select name="application_id" required defaultValue="" onChange={handleCandidateChange}>
              <option value="" disabled>Select a candidate…</option>
              {!hasOptions && <option value="">No candidates yet</option>}
              {applications.length > 0 && (
                <optgroup label="Job applications">
                  {applications.map((a) => (
                    <option key={a.id} value={a.id} data-position={a.position ?? ""} data-source="">
                      {a.candidate_name} — {a.candidate_email}
                    </option>
                  ))}
                </optgroup>
              )}
              {walkins.length > 0 && (
                <optgroup label="Walk-in queue">
                  {walkins.map((w) => (
                    <option
                      key={w.id}
                      value={`walkin:${w.id}`}
                      data-position={w.position_applied ?? ""}
                      data-source={w.source ?? ""}
                    >
                      {w.name} — {w.email} ({w.position_applied})
                    </option>
                  ))}
                </optgroup>
              )}
              {history.length > 0 && (
                <optgroup label="Past interview history">
                  {history.map((h) => (
                    <option
                      key={h.email}
                      value={`history:${h.email}::${h.name}::${h.position}`}
                      data-position={h.position ?? ""}
                      data-source={h.source ?? ""}
                    >
                      {h.name} — {h.email}{h.position ? ` (${h.position})` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <label>Role</label>
            <input
              name="role"
              placeholder="e.g. Data Analyst"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />

            <label>Source / Referral</label>
            <input
              name="source"
              placeholder="e.g. Walk-in, Referral, Naukri"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />

            <label>Interviewer name</label>
            <input name="interviewer_name" placeholder="Who is conducting this round" />
            <label>Round</label>
            <input name="round" type="number" min={1} defaultValue={1} />
            <label>Interview date</label>
            <input
              name="interview_date"
              type="date"
              required
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
            />
            <label>Outcome</label>
            <select name="outcome" defaultValue="pending">
              <option value="pending">Pending</option>
              <option value="passed">Selected</option>
              <option value="rejected">Rejected</option>
            </select>
            <label>Feedback</label>
            <textarea name="feedback" rows={3}></textarea>

            {error && (
              <p style={{ color: "#e2493d", fontSize: 12, marginTop: 8 }}>{error}</p>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="submit" disabled={isPending || !hasOptions}>
                {isPending ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                style={{
                  background: "transparent", border: "1px solid var(--border, #444)",
                  color: "var(--text-dim)",
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}