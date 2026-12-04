"use client";

import { useState, useTransition } from "react";
import { confirmAndBookSlot } from "./actions";

export default function ScheduleForm({ token }: { token: string }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [eventLink, setEventLink] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData();
    formData.set("token", token);
    formData.set("date", date);
    formData.set("time", time);

    startTransition(async () => {
      try {
        const result = await confirmAndBookSlot(formData);
        setEventLink(result.eventLink);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to confirm and book.");
      }
    });
  }

  if (eventLink) {
    return (
      <div>
        <p>✅ Confirmed and booked on your Google Calendar.</p>
        <a href={eventLink} target="_blank" rel="noreferrer">View event</a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>Date</label>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required style={{ width: "100%", marginBottom: 10 }} />
      <label>Time</label>
      <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required style={{ width: "100%", marginBottom: 10 }} />
      {error && <p style={{ color: "#e2493d", fontSize: 12, marginBottom: 8 }}>{error}</p>}
      <button type="submit" disabled={isPending}>{isPending ? "Booking..." : "Confirm & book"}</button>
    </form>
  );
}