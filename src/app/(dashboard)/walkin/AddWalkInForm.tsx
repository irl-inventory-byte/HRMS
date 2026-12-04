"use client";

import { useRef, useState, useTransition } from "react";

export default function AddWalkInForm({
  addWalkIn,
}: {
  addWalkIn: (formData: FormData) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return; // guard against a second click while the first is still in flight
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        await addWalkIn(formData);
        formRef.current?.reset();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add candidate.");
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit}>
      <label>Name</label><input name="name" required disabled={isPending} />
      <label>Email</label><input name="email" type="email" required disabled={isPending} />
      <label>Phone</label><input name="phone" disabled={isPending} />
      <label>Position applied for</label><input name="position_applied" required disabled={isPending} />
      <label>Source</label>
      <input name="source" defaultValue="Walk-in" placeholder="e.g. Walk-in, Referral, Naukri" disabled={isPending} />
      {error && <p style={{ color: "#e2493d", fontSize: 12, margin: "4px 0 10px" }}>{error}</p>}
      <button type="submit" disabled={isPending}>{isPending ? "Adding..." : "Add to queue"}</button>
    </form>
  );
}