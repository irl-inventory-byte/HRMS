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

  const { error } = await supabase
    .from("interview_entries")
    .update({ manager_confirmed: decision })
    .eq("id", row.id);

  if (error) {
    return new NextResponse(`Could not record your response: ${error.message}`, { status: 500 });
  }

  const name = row.candidate_name ?? "this candidate";
  const message =
    decision === "yes"
      ? `Thanks! You've confirmed the interview slot for ${name}.`
      : `Got it — you've declined the proposed slot for ${name}. HR has been notified to reschedule.`;

  return new NextResponse(
    `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center;">
      <h2>${decision === "yes" ? "✅ Confirmed" : "❌ Declined"}</h2>
      <p>${message}</p>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}