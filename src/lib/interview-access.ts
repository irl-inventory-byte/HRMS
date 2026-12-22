import "server-only";
import { query, queryOne } from "@/lib/db";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Same rule the old database policy enforced: admin and HR can update any
 * interview; an interviewer can only update interviews they logged.
 */
export async function assertCanUpdateInterview(current: CurrentUser, interviewId: string) {
  const row = await queryOne<{ interviewer_id: string | null }>(
    "SELECT interviewer_id FROM interview_entries WHERE id = $1",
    [interviewId]
  );
  if (!row) throw new Error("Could not find that interview.");
  if (current.role === "admin" || current.role === "hr") return;
  if (current.role === "interviewer" && current.user && row.interviewer_id === current.user.id) return;
  throw new Error("You can only update interviews you logged yourself.");
}

/**
 * Profiles are private: admins can read every profile, everyone else only
 * their own. Used to show interviewer emails next to interviews.
 */
export async function getVisibleProfileEmails(current: CurrentUser, ids: string[]) {
  if (ids.length === 0 || !current.user) return [] as { id: string; email: string }[];
  const isAdmin = current.realRole === "admin";
  return query<{ id: string; email: string }>(
    `SELECT id, email FROM profiles WHERE id = ANY($1::uuid[]) AND ($2::boolean OR id = $3::uuid)`,
    [ids, isAdmin, current.user.id]
  );
}
