"use client";

import { useMemo, useRef, useState, useTransition } from "react";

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

type Manager = {
  id: string;
  full_name: string;
  email: string;
};

type CandidateOption = {
  value: string;
  label: string;
  position: string;
  source: string;
  group: "Job applications" | "Walk-in queue" | "Past interview history";
};

export default function LogInterviewForm({
  recordInterview,
  applications,
  walkins,
  history = [],
  managers = [],
}: {
  recordInterview: (formData: FormData) => Promise<void>;
  applications: Application[];
  walkins: WalkIn[];
  history?: HistoryCandidate[];
  managers?: Manager[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [role, setRole] = useState("");
  const [source, setSource] = useState("");
  const [interviewDate, setInterviewDate] = useState(todayStr);
  const [outcome, setOutcome] = useState("pending");
  const [managerId, setManagerId] = useState("");
  const [nextRoundDate, setNextRoundDate] = useState("");

  const [selectedValue, setSelectedValue] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");
  const [query, setQuery] = useState("");
  const [comboOpen, setComboOpen] = useState(false);

  const allOptions: CandidateOption[] = useMemo(() => {
    const fromApps: CandidateOption[] = applications.map((a) => ({
      value: a.id,
      label: `${a.candidate_name} — ${a.candidate_email}`,
      position: a.position ?? "",
      source: "",
      group: "Job applications",
    }));
    const fromWalkins: CandidateOption[] = walkins.map((w) => ({
      value: `walkin:${w.id}`,
      label: `${w.name} — ${w.email} (${w.position_applied})`,
      position: w.position_applied ?? "",
      source: w.source ?? "",
      group: "Walk-in queue",
    }));
    const fromHistory: CandidateOption[] = history.map((h) => ({
      value: `history:${h.email}::${h.name}::${h.position}`,
      label: `${h.name} — ${h.email}${h.position ? ` (${h.position})` : ""}`,
      position: h.position ?? "",
      source: h.source ?? "",
      group: "Past interview history",
    }));
    return [...fromApps, ...fromWalkins, ...fromHistory];
  }, [applications, walkins, history]);

  const hasOptions = allOptions.length > 0;

  const visibleOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allOptions.filter((o) => o.group !== "Past interview history").slice(0, 50);
    }
    return allOptions.filter((o) => o.label.toLowerCase().includes(q)).slice(0, 50);
  }, [allOptions, query]);

  const groupedVisible = useMemo(() => {
    const groups: Record<string, CandidateOption[]> = {};
    for (const o of visibleOptions) {
      groups[o.group] = groups[o.group] ?? [];
      groups[o.group].push(o);
    }
    return groups;
  }, [visibleOptions]);

  const selectedManager = managers.find((m) => m.id === managerId) ?? null;

  function handleClose() {
    setOpen(false);
    setError(null);
    setRole("");
    setSource("");
    setInterviewDate(todayStr);
    setOutcome("pending");
    setManagerId("");
    setNextRoundDate("");
    setSelectedValue("");
    setSelectedLabel("");
    setQuery("");
    setComboOpen(false);
    formRef.current?.reset();
  }

  function selectOption(opt: CandidateOption) {
    setSelectedValue(opt.value);
    setSelectedLabel(opt.label);
    setQuery("");
    setComboOpen(false);
    setRole(opt.position || "");
    setSource(opt.source || "");
    if (!interviewDate) setInterviewDate(todayStr);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedValue) {
      setError("Please select a candidate first.");
      return;
    }
    const formData = new FormData(e.currentTarget);
    formData.set("application_id", selectedValue);
    if (outcome === "passed" && selectedManager) {
      formData.set("manager_id", selectedManager.id);
      formData.set("manager_name", selectedManager.full_name);
      formData.set("manager_email", selectedManager.email);
      formData.set("next_round_date", nextRoundDate);
    }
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
          position: "absolute", right: 0, top: "calc(100% + 8px)", width: 360, zIndex: 10,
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
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={hasOptions ? "Search by name or email…" : "No candidates yet"}
                value={comboOpen ? query : selectedLabel}
                disabled={!hasOptions}
                onFocus={() => { setComboOpen(true); setQuery(""); }}
                onChange={(e) => { setQuery(e.target.value); setComboOpen(true); }}
                onBlur={() => { setTimeout(() => setComboOpen(false), 150); }}
                style={{ width: "100%" }}
              />
              {comboOpen && hasOptions && (
                <div
                  style={{
                    position: "absolute", left: 0, right: 0, top: "calc(100% + 2px)",
                    maxHeight: 220, overflowY: "auto", background: "var(--bg-card, #1c1c24)",
                    border: "1px solid var(--border, #444)", borderRadius: 6, zIndex: 20,
                  }}
                >
                  {Object.keys(groupedVisible).length === 0 && (
                    <div style={{ padding: "8px 10px", fontSize: 12, color: "var(--text-dim)" }}>
                      No matches.
                    </div>
                  )}
                  {!query && (
                    <div style={{ padding: "6px 10px", fontSize: 11, color: "var(--text-dim)" }}>
                      Type a name to search past interview history too.
                    </div>
                  )}
                  {Object.entries(groupedVisible).map(([group, opts]) => (
                    <div key={group}>
                      <div style={{ padding: "4px 10px", fontSize: 11, fontWeight: 700, color: "var(--text-dim)" }}>
                        {group}
                      </div>
                      {opts.map((o) => (
                        <div
                          key={o.value}
                          onMouseDown={(e) => { e.preventDefault(); selectOption(o); }}
                          style={{ padding: "6px 10px", fontSize: 13, cursor: "pointer" }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-mid)")}
                          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                        >
                          {o.label}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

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
            <select name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="pending">Pending</option>
              <option value="passed">Selected</option>
              <option value="rejected">Rejected</option>
            </select>

            {outcome === "passed" && (
              <div style={{ border: "1px dashed var(--border, #444)", borderRadius: 6, padding: 10, marginBottom: 10 }}>
                <p style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 0, marginBottom: 8 }}>
                  This candidate will be queued for round {"{round + 1}"}. Pick a manager to run it — they'll get an email to confirm.
                </p>
                <label>Manager for next round</label>
                <select value={managerId} onChange={(e) => setManagerId(e.target.value)}>
                  <option value="">No manager / decide later</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>{m.full_name} — {m.email}</option>
                  ))}
                </select>
                <label>Proposed next-round date</label>
                <input
                  type="date"
                  value={nextRoundDate}
                  onChange={(e) => setNextRoundDate(e.target.value)}
                />
              </div>
            )}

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