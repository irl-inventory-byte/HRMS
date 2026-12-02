"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function addWalkIn(formData: FormData) {
  const supabase = createClient();

  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const phone = (formData.get("phone") as string) || null;
  const position_applied = formData.get("position_applied") as string;
  const source = (formData.get("source") as string) || "Walk-in";

  if (!name || !email || !position_applied) {
    throw new Error("Name, email, and position applied for are required.");
  }

  const { error } = await supabase.from("walkin_candidates").insert({
    name,
    email,
    phone,
    position_applied,
    source,
  });

  if (error) {
    throw new Error(`Failed to add candidate to queue: ${error.message}`);
  }

  revalidatePath("/walkin");
}

export async function advanceQueue(id: string, status: "in_progress" | "done") {
  const supabase = createClient();
  const { error } = await supabase.from("walkin_candidates").update({ queue_status: status }).eq("id", id);
  if (error) {
    throw new Error(`Failed to update status: ${error.message}`);
  }
  revalidatePath("/walkin");
}