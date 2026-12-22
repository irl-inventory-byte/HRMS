"use server";
import { revalidatePath } from "next/cache";
import { query, queryOne } from "@/lib/db";
import { getCurrentUserAndRole } from "@/lib/current-user";

async function checkAdminOrHr(): Promise<string | null> {
  const { user, role } = await getCurrentUserAndRole();
  if (!user) return "You must be signed in.";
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

    await query("INSERT INTO job_openings (title, vacancies, status) VALUES ($1, $2, 'open')", [title, vacancies]);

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

    await query("UPDATE job_openings SET title = $1, vacancies = $2, status = $3 WHERE id = $4", [title, vacancies, status, id]);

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
    await query("DELETE FROM job_openings WHERE id = $1", [id]);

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
    // Open to the public (the /apply page), so validate everything here.
    const job_opening_id = String(formData.get("job_opening_id") ?? "").trim();
    const candidate_name = String(formData.get("candidate_name") ?? "").trim();
    const candidate_email = String(formData.get("candidate_email") ?? "").trim().toLowerCase();
    const candidate_phone = String(formData.get("candidate_phone") ?? "").trim() || null;
    const resume_url = String(formData.get("resume_url") ?? "").trim() || null;

    if (!candidate_name || candidate_name.length > 200) return { ok: false, error: "Please enter your name." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate_email) || candidate_email.length > 254) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    if (candidate_phone && candidate_phone.length > 40) return { ok: false, error: "Phone number is too long." };
    if (resume_url && (!/^https?:\/\//i.test(resume_url) || resume_url.length > 2000)) {
      return { ok: false, error: "Resume link must start with http:// or https://." };
    }

    const opening = await queryOne("SELECT id FROM job_openings WHERE id::text = $1 AND status = 'open'", [job_opening_id]);
    if (!opening) return { ok: false, error: "That position is no longer open." };

    // A repeat application to the same opening is auto-rejected.
    const existing = await queryOne(
      "SELECT id FROM job_applications WHERE job_opening_id = $1 AND lower(candidate_email) = $2 LIMIT 1",
      [job_opening_id, candidate_email]
    );

    await query(
      `INSERT INTO job_applications (job_opening_id, candidate_name, candidate_email, candidate_phone, resume_url, status)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [job_opening_id, candidate_name, candidate_email, candidate_phone, resume_url, existing ? "duplicate_rejected" : "new"]
    );

    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error submitting application." };
  }
}