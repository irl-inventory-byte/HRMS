import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/send-email";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const decision = req.nextUrl.searchParams.get("decision");

  if (!token || (decision !== "yes" && decision !== "no")) {
    return new NextResponse("Invalid confirmation link.", { status: 400 });
  }

  const supabase = createClient();
  const { data: reqRow, error: fetchErr } = await supabase
    .from("hiring_requests")
    .select("*")
    .eq("confirm_token", token)
    .single();

  if (fetchErr || !reqRow) {
    return new NextResponse("This confirmation link is invalid or has already been used.", { status: 404 });
  }

  if (reqRow.manager_confirmed !== "pending") {
    return new NextResponse(`This request was already ${reqRow.manager_confirmed === "yes" ? "approved" : "rejected"}.`, { status: 200 });
  }

  const newStatus = decision === "yes" ? "awaiting_hr" : "rejected";
  const { error } = await supabase
    .from("hiring_requests")
    .update({ manager_confirmed: decision, status: newStatus })
    .eq("confirm_token", token);

  if (error) {
    return new NextResponse(`Failed to record your decision: ${error.message}`, { status: 500 });
  }

  if (decision === "yes") {
    const { data: hrUsers } = await supabase
      .from("allowed_users")
      .select("email, full_name")
      .in("role", ["hr", "admin"]);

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
    await supabase.from("hiring_requests").update({ hr_notified: true }).eq("confirm_token", token);
  }

  return new NextResponse(
    decision === "yes"
      ? "Thanks — you've approved this hiring request. HR has been notified."
      : "You've rejected this hiring request.",
    { status: 200 }
  );
}