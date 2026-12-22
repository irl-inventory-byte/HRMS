"use server";

import { query, queryOne } from "@/lib/db";

// Public QR check-in for walk-in candidates (no sign-in), so validate input here.
export async function selfCheckIn(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const position_applied = String(formData.get("position_applied") ?? "").trim();
  const source = String(formData.get("source") ?? "").trim() || "QR Check-in";

  if (!name || name.length > 200) return { success: false, error: "Please enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { success: false, error: "Please enter a valid email address." };
  }
  if (!position_applied || position_applied.length > 200) return { success: false, error: "Please choose a position." };
  if ((phone && phone.length > 40) || source.length > 100) return { success: false, error: "Some details are too long." };

  const existing = await queryOne(
    "SELECT id FROM walkin_candidates WHERE email = $1 AND position_applied = $2 AND queue_status <> 'done' LIMIT 1",
    [email, position_applied]
  );

  if (existing) {
    return { success: false, error: "You've already checked in for this position. A team member will be with you shortly." };
  }

  try {
    await query(
      "INSERT INTO walkin_candidates (name, email, phone, position_applied, source) VALUES ($1, $2, $3, $4, $5)",
      [name, email, phone, position_applied, source]
    );
  } catch (error) {
    console.error("Check-in failed:", error instanceof Error ? error.message : error);
    return { success: false, error: "Check-in failed. Please ask a team member for help." };
  }

  return { success: true, error: null };
}
