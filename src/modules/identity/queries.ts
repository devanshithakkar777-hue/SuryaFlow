import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function listTeam() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .order("is_active", { ascending: false })
    .order("full_name");
  if (error) throw new Error("Could not load the team", { cause: error });
  return data;
}
