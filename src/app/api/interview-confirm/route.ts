import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const decision = req.nextUrl.searchParams.get("decision");

  if (!token || !decision || !["yes", "no"].includes(decision)) {
    return new NextResponse("Invalid confirmation link.", { status: 400 });
  }

  // Same as before the move: the link only works for a signed-in user.
  const { user } = await getCurrentUserAndRole();
  if (!user) {
    return NextResponse.redirect(new URL(`/login?returnTo=${encodeURIComponent(`/api/interview-confirm?token=${token}&decision=${decision}`)}`, req.nextUrl.origin));
  }

  const row = await queryOne<{ id: string; candidate_name: string | null; candidate_email: string; manager_confirmed: string | null }>(
    "SELECT id, candidate_name, candidate_email, manager_confirmed FROM interview_entries WHERE confirm_token = $1",
    [token]
  );

  if (!row) {
    return new NextResponse("This confirmation link is invalid or has already been used.", { status: 404 });
  }

  if (decision === "yes") {
    // Don't mark confirmed yet — send the manager to pick a slot and book
    // their Google Calendar first; that page finalizes manager_confirmed.
    return NextResponse.redirect(new URL(`/schedule-interview/${encodeURIComponent(token)}`, req.nextUrl.origin));
  }

  try {
    await query("UPDATE interview_entries SET manager_confirmed = 'no' WHERE id = $1", [row.id]);
  } catch (error) {
    return new NextResponse(`Could not record your response: ${error instanceof Error ? error.message : "unknown error"}`, { status: 500 });
  }

  const name = (row.candidate_name ?? "this candidate").replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return new NextResponse(
    `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center;">
      <h2>❌ Declined</h2>
      <p>Got it — you've declined the proposed slot for ${name}. HR has been notified to reschedule.</p>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}