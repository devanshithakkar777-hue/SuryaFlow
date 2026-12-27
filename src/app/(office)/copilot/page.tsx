import type { Metadata } from "next";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { param, type SearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { openCase } from "@/modules/copilot/answer";
import { CopilotPanel } from "@/modules/copilot/components/copilot-panel";
import { definitionOf, suggestedIntents } from "@/modules/copilot/intents";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Ask SuryaFlow" };

export default async function CopilotPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const applicationId = z.uuid().safeParse(param(await searchParams, "application")).data;
  const about = applicationId ? await openCase(await createClient(), applicationId) : null;
  const suggestions = suggestedIntents(member.role).map((suggestion) => ({
    ...suggestion,
    needsCase: ["case", "customer"].includes(definitionOf(suggestion.intent).needs),
  }));
  return (
    <>
      <PageHeader
        title="Ask SuryaFlow"
        description="Answers come from your own records, with links to check them. Nothing is changed or sent from here."
      />
      {/* A new case starts with an empty panel, so an answer is never shown beside another case's name. */}
      <CopilotPanel key={about?.id ?? "all"} about={about} suggestions={suggestions} />
    </>
  );
}
