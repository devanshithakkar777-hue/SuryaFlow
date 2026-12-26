import "server-only";
import { createClient } from "@/lib/supabase/server";

/** The newest published version of a scheme, with its stages, documents and recorded intake status. */
export async function getSchemeReference(schemeCode: string) {
  const supabase = await createClient();
  const [version, intake] = await Promise.all([
    supabase
      .from("scheme_versions")
      .select(
        `id, version, effective_from, source_note, schemes(name),
         scheme_stages(code, label, position, actor, is_official, is_skippable, due_from_stage,
           official_due_days, internal_due_days, deadline_note, rule_refs),
         scheme_document_requirements(required_for_stage, basis, note, rule_refs, document_types(label))`,
      )
      .eq("scheme_code", schemeCode)
      .eq("is_published", true)
      .order("version", { ascending: false })
      .order("position", { referencedTable: "scheme_stages" })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("scheme_intake_status")
      .select("id, status, effective_on, source_title, source_url, is_primary_source, note, recorded_at")
      .eq("scheme_code", schemeCode)
      .order("effective_on", { ascending: false })
      .order("recorded_at", { ascending: false }),
  ]);
  if (version.error) throw new Error("Could not load the scheme", { cause: version.error });
  if (intake.error) throw new Error("Could not load the scheme status", { cause: intake.error });
  return { version: version.data, intake: intake.data };
}
