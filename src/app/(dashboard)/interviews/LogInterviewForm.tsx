"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/Toast";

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
  currentUserName = "",
}: {
  recordInterview: (formData: FormData) => Promise<void>;
  applications: Application[];
  walkins: WalkIn[];
  history?: HistoryCandidate[];
  managers?: Manager[];
  currentUserName?: string;
}) {
  const { showToast } = useToast();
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
    const pool = q
      ? allOptions.filter((o) => o.label.toLowerCase().includes(q))
      : allOptions.filter((o) => o.group !== "Past interview history");

    const perGroupCap = 50;
    const counts: Record<string, number> = {};
    const result: CandidateOption[] = [];
    for (const o of pool) {
      counts[o.group] = (counts[o.group] ?? 0) + 1;
      if (counts[o.group] <= perGroupCap) result.push(o);
    }
    return result;
  }, [allOptions, query]);

  const groupedVisible = useMemo(() => {
    const groups: Record<string, CandidateOption[]> = {};
    for (const o of visibleOptions) {
      groups[o.group] = groups[o.group] ?? [];
      groups[o.group].push(o);
    }
    return groups;
  }, [visibleOptions]);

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
    formData.set("interviewer_name", currentUserName || "");

    if (outcome === "passed" && managerId) {
      const m = managers.find((mm) => mm.id === managerId);
      if (m) {
        formData.set("manager_id", m.id);
        formData.set("manager_name", m.full_name);
        formData.set("manager_email", m.email);
      }
      if (nextRoundDate) {
        formData.set("next_round_date", nextRoundDate);
      }
    }

    setError(null);
    startTransition(async () => {
      try {
        await recordInterview(formData);
        showToast("Interview logged successfully.");
        handleClose();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to save interview.";
        setError(msg);
        showToast(msg, "error");
      }
    });
  }

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          background: "linear-gradient(135deg, #6D89F4, #8F6DF4)",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          padding: "8px 14px",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        + Log interview
      </button>

      {open && (
        <div
          className="card"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 8px)",
            width: 360,
            zIndex: 10,
            maxHeight: "80vh",
            overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>Log interview</h4>
            <button
              type="button"
              onClick={handleClose}
              style={{ background: "none", border: "none", color: "var(--text-dim)", cursor: "pointer", fontSize: 13 }}
            >
              ← Back
            </button>
          </div>

          <form ref={formRef} onSubmit={handleSubmit}>
            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Application</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder={hasOptions ? "Search by name or email…" : "No candidates yet"}
                value={comboOpen ? query : selectedLabel}
                disabled={!hasOptions}
                onFocus={() => {
                  setComboOpen(true);
                  setQuery("");
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setComboOpen(true);
                }}
                onBlur={() => {
                  setTimeout(() => setComboOpen(false), 150);
                }}
                style={{ width: "100%", marginBottom: 10 }}
              />
              {comboOpen && hasOptions && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: "calc(100% + 2px)",
                    maxHeight: 220,
                    overflowY: "auto",
                    background: "var(--card-bg, #232329)",
                    border: "1px solid var(--border, #35353F)",
                    borderRadius: 8,
                    zIndex: 20,
                    padding: 4,
                  }}
                >
                  {visibleOptions.length === 0 && (
                    <div style={{ padding: 8, fontSize: 12, color: "var(--text-dim)" }}>No matches.</div>
                  )}
                  {!query.trim() && (
                    <div style={{ padding: "4px 8px", fontSize: 11, color: "var(--text-dim)" }}>
                      Type a name to search past interview history too.
                    </div>
                  )}
                  {Object.entries(groupedVisible).map(([group, opts]) => (
                    <div key={group}>
                      <div style={{ padding: "4px 8px", fontSize: 10, textTransform: "uppercase", color: "var(--text-dim)" }}>
                        {group}
                      </div>
                      {opts.map((o) => (
                        <div
                          key={o.value}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectOption(o);
                          }}
                          style={{ padding: "6px 8px", fontSize: 13, cursor: "pointer", borderRadius: 6 }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--hover, #2B2B33)")}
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

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Role</label>
            <input
              name="role"
              placeholder="e.g. Data Analyst"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={{ width: "100%", marginBottom: 10 }}
            />

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Source / Referral</label>
            <input
              name="source"
              placeholder="e.g. Walk-in, Referral, Naukri"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              style={{ width: "100%", marginBottom: 10 }}
            />

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Interviewer name</label>
            <input
              name="interviewer_name"
              value={currentUserName || "—"}
              readOnly
              style={{ width: "100%", marginBottom: 10, opacity: 0.8, cursor: "not-allowed" }}
            />

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Round</label>
            <input name="round" type="number" min={1} defaultValue={1} style={{ width: "100%", marginBottom: 10 }} />

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Interview date</label>
            <input
              name="interview_date"
              type="date"
              required
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              style={{ width: "100%", marginBottom: 10 }}
            />

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Outcome</label>
            <select
              name="outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              style={{ width: "100%", marginBottom: 10 }}
            >
              <option value="pending">Pending</option>
              <option value="hold">On hold</option>
              <option value="passed">Selected</option>
              <option value="rejected">Rejected</option>
            </select>

            {outcome === "passed" && (
              <div
                style={{
                  border: "1px dashed var(--border, #6D89F4)",
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 10,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Assign a manager for the next round
                </div>

                <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Manager for next round</label>
                <select
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                  style={{ width: "100%", marginBottom: 10 }}
                >
                  <option value="">— Select a manager —</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.email})
                    </option>
                  ))}
                </select>
                {managers.length === 0 && (
                  <p style={{ fontSize: 11, color: "var(--text-dim)", marginTop: -6, marginBottom: 10 }}>
                    No managers found. Add people with role &quot;manager&quot; in the People page.
                  </p>
                )}

                <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Proposed next-round date</label>
                <input
                  type="date"
                  value={nextRoundDate}
                  onChange={(e) => setNextRoundDate(e.target.value)}
                  style={{ width: "100%" }}
                />
                {managerId && (
                  <p style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 6, marginBottom: 0 }}>
                    An email will be sent to the manager asking them to confirm this slot.
                  </p>
                )}
              </div>
            )}

            <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Feedback</label>
            <textarea name="feedback" rows={3} style={{ width: "100%", marginBottom: 10 }}></textarea>

            {error && <p style={{ color: "#e2493d", fontSize: 12, marginTop: 8 }}>{error}</p>}

            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="submit" disabled={isPending || !hasOptions}>
                {isPending ? "Saving..." : "Save"}
              </button>
              <button type="button" onClick={handleClose} disabled={isPending}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}