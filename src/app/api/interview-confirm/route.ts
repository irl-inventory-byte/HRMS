import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const decision = req.nextUrl.searchParams.get("decision");

  if (!token || !decision || !["yes", "no"].includes(decision)) {
    return new NextResponse("Invalid confirmation link.", { status: 400 });
  }

  const supabase = createClient();
  const { data: row, error: findErr } = await supabase
    .from("interview_entries")
    .select("id, candidate_name, candidate_email, manager_confirmed")
    .eq("confirm_token", token)
    .maybeSingle();

  if (findErr || !row) {
    return new NextResponse("This confirmation link is invalid or has already been used.", { status: 404 });
  }

  if (decision === "yes") {
    // Don't mark confirmed yet — send the manager to pick a slot and book
    // their Google Calendar first; that page finalizes manager_confirmed.
    return NextResponse.redirect(new URL(`/schedule-interview/${token}`, req.url));
  }

  const { error } = await supabase
    .from("interview_entries")
    .update({ manager_confirmed: "no" })
    .eq("id", row.id);

  if (error) {
    return new NextResponse(`Could not record your response: ${error.message}`, { status: 500 });
  }

  const name = row.candidate_name ?? "this candidate";
  return new NextResponse(
    `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center;">
      <h2>❌ Declined</h2>
      <p>Got it — you've declined the proposed slot for ${name}. HR has been notified to reschedule.</p>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}