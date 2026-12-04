"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserAndRole } from "@/lib/current-user";

async function checkAdminOrHr(): Promise<string | null> {
  const { role } = await getCurrentUserAndRole();
  if (!["admin", "hr"].includes(role ?? "")) {
    return `Only admin or HR can manage job openings. (Your role: ${role ?? "none"})`;
  }
  return null;
}

export async function createJobOpening(
  formData: FormData
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const denyReason = await checkAdminOrHr();
    if (denyReason) return { ok: false, error: denyReason };

    const title = formData.get("title") as string;
    const vacancies = Number(formData.get("vacancies")) || 1;

    const supabase = createClient();
    const { error } = await supabase.from("job_openings").insert({ title, vacancies, status: "open" });
    if (error) return { ok: false, error: error.message };

    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error creating opening." };
  }
}

export async function updateJobOpening(
  formData: FormData
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const denyReason = await checkAdminOrHr();
    if (denyReason) return { ok: false, error: denyReason };

    const id = formData.get("id") as string;
    const title = formData.get("title") as string;
    const vacancies = Number(formData.get("vacancies")) || 1;
    const status = formData.get("status") as string;

    const supabase = createClient();
    const { error } = await supabase.from("job_openings").update({ title, vacancies, status }).eq("id", id);
    if (error) return { ok: false, error: error.message };

    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error updating opening." };
  }
}

export async function deleteJobOpening(
  formData: FormData
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const denyReason = await checkAdminOrHr();
    if (denyReason) return { ok: false, error: denyReason };

    const id = formData.get("id") as string;
    const supabase = createClient();
    const { error } = await supabase.from("job_openings").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };

    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error deleting opening." };
  }
}

export async function submitApplication(
  formData: FormData
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const job_opening_id = formData.get("job_opening_id") as string;
    const candidate_name = formData.get("candidate_name") as string;
    const candidate_email = (formData.get("candidate_email") as string).trim().toLowerCase();
    const candidate_phone = formData.get("candidate_phone") as string;
    const resume_url = formData.get("resume_url") as string;

    const supabase = createClient();
    const { data: existing } = await supabase
      .from("job_applications")
      .select("id")
      .eq("job_opening_id", job_opening_id)
      .eq("candidate_email", candidate_email)
      .maybeSingle();

    const { error } = await supabase.from("job_applications").insert({
      job_opening_id, candidate_name, candidate_email, candidate_phone, resume_url,
      status: existing ? "duplicate_rejected" : "new",
    });
    if (error) return { ok: false, error: error.message };

    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error submitting application." };
  }
}