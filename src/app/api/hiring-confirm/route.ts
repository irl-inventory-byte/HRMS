import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";
import { sendEmail } from "@/lib/send-email";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const decision = req.nextUrl.searchParams.get("decision");

  if (!token || (decision !== "yes" && decision !== "no")) {
    return new NextResponse("Invalid confirmation link.", { status: 400 });
  }

  // Same as before the move: the link only works for a signed-in user.
  const { user } = await getCurrentUserAndRole();
  if (!user) {
    return NextResponse.redirect(new URL(`/login?returnTo=${encodeURIComponent(`/api/hiring-confirm?token=${token}&decision=${decision}`)}`, req.nextUrl.origin));
  }

  const reqRow = await queryOne("SELECT * FROM hiring_requests WHERE confirm_token::text = $1", [token]);

  if (!reqRow) {
    return new NextResponse("This confirmation link is invalid or has already been used.", { status: 404 });
  }

  if (reqRow.manager_confirmed !== "pending") {
    return new NextResponse(`This request was already ${reqRow.manager_confirmed === "yes" ? "approved" : "rejected"}.`, { status: 200 });
  }

  const newStatus = decision === "yes" ? "awaiting_hr" : "rejected";
  try {
    await query("UPDATE hiring_requests SET manager_confirmed = $1, status = $2 WHERE id = $3", [decision, newStatus, reqRow.id]);
  } catch (error) {
    return new NextResponse(`Failed to record your decision: ${error instanceof Error ? error.message : "unknown error"}`, { status: 500 });
  }

  if (decision === "yes") {
    const hrUsers = await query<{ email: string; full_name: string | null }>(
      "SELECT email, full_name FROM allowed_users WHERE role IN ('hr', 'admin')"
    );

    for (const hrUser of hrUsers ?? []) {
      await sendEmail({
        to: hrUser.email,
        subject: `Hiring request approved — ${reqRow.position_title}`,
        html: `
          <p>Hi ${hrUser.full_name ?? ""},</p>
          <p>A hiring request for <strong>${reqRow.vacancies}</strong> opening(s) of
          <strong>${reqRow.position_title}</strong> (${reqRow.request_type === "replacement" ? "replacement" : "new opening"})
          has been approved by <strong>${reqRow.approver_name ?? reqRow.approver_email}</strong> and is ready to action.</p>
        `,
      });
    }
    await query("UPDATE hiring_requests SET hr_notified = true WHERE id = $1", [reqRow.id]);
  }

  return new NextResponse(
    decision === "yes"
      ? "Thanks — you've approved this hiring request. HR has been notified."
      : "You've rejected this hiring request.",
    { status: 200 }
  );
}