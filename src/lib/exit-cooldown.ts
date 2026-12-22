import "server-only";
import { query } from "@/lib/db";

// How long an exited employee is blocked from being treated as a fresh candidate.
export const EXIT_COOLDOWN_MONTHS = 2;

export type ExitCooldownInfo = {
  name: string;
  exit_date: string;
  daysSinceExit: number;
  daysLeft: number;
};

/**
 * Given a list of candidate emails, returns a map of (lowercased email) -> cooldown info
 * for anyone who exited the company within the last EXIT_COOLDOWN_MONTHS months.
 */
export async function getExitCooldownMap(emails: (string | null | undefined)[]) {
  const cleaned = Array.from(
    new Set(emails.filter((e): e is string => !!e).map((e) => e.trim().toLowerCase()))
  );
  const map = new Map<string, ExitCooldownInfo>();
  if (cleaned.length === 0) return map;

  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - EXIT_COOLDOWN_MONTHS);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const data = await query<{ name: string; office_email: string | null; personal_email: string | null; status: string; exit_date: string | null }>(
    "SELECT name, office_email, personal_email, status, exit_date FROM employees WHERE status = 'exited' AND exit_date >= $1",
    [cutoffStr]
  );

  const today = new Date();
  for (const e of data ?? []) {
    if (!e.exit_date) continue;
    const empEmails = [e.office_email, e.personal_email]
      .filter((x): x is string => !!x)
      .map((x) => x.toLowerCase());

    const matched = empEmails.find((em) => cleaned.includes(em));
    if (!matched) continue;

    const exitDate = new Date(e.exit_date);
    const daysSinceExit = Math.max(0, Math.floor((today.getTime() - exitDate.getTime()) / (1000 * 60 * 60 * 24)));
    const cooldownEnd = new Date(exitDate);
    cooldownEnd.setMonth(cooldownEnd.getMonth() + EXIT_COOLDOWN_MONTHS);
    const daysLeft = Math.max(0, Math.ceil((cooldownEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));

    map.set(matched, { name: e.name, exit_date: e.exit_date, daysSinceExit, daysLeft });
  }

  return map;
}