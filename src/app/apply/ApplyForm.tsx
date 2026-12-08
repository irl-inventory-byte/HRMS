"use client";

import { useState, useTransition } from "react";

type Opening = { id: string; title: string };

export default function ApplyForm({
  submitApplication,
  openings,
  defaultEmail,
}: {
  submitApplication: (formData: FormData) => Promise<{ ok: true } | { ok: false; error: string }>;
  openings: Opening[];
  defaultEmail: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await submitApplication(formData);
      if (result.ok) {
        setSubmitted(true);
      } else {
        setError(result.error);
      }
    });
  }

  if (submitted) {
    return <p>Your application has been submitted. We'll be in touch.</p>;
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>Job opening</label>
      <select name="job_opening_id" required>
        {openings.map((o) => (
          <option key={o.id} value={o.id}>{o.title}</option>
        ))}
      </select>

      <label>Candidate name</label>
      <input name="candidate_name" required />

      <label>Candidate email</label>
      <input name="candidate_email" type="email" defaultValue={defaultEmail} required />

      <label>Phone</label>
      <input name="candidate_phone" />

      <label>Resume URL</label>
      <input name="resume_url" />

      {error && <p style={{ color: "#e2493d", fontSize: 12, marginTop: 8 }}>{error}</p>}

      <button type="submit" disabled={isPending}>
        {isPending ? "Submitting..." : "Submit application"}
      </button>
    </form>
  );
}