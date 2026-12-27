import type { Metadata } from "next";
import { DetailList } from "@/components/detail-list";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { listAiUseToday } from "@/modules/ai-history/limits";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { getLastAiUse, isAiSetUp } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "AI" };

const FEATURES = [
  {
    name: "Reading documents",
    use: "Suggests the values it finds in a document. A person checks each one before it counts.",
    without: "Staff type the values by hand.",
  },
  {
    name: "Suggesting a document type",
    use: "Proposes what kind of document a new file is. A person confirms or changes it.",
    without: "Staff choose the type.",
  },
  {
    name: "Application summaries and questions",
    use: "Puts recorded facts into sentences for staff and answers questions about one application.",
    without: "The recorded facts stay on the application page, without a written summary.",
  },
  {
    name: "Explaining a reason for attention",
    use: "Words the reasons that the rules have already found.",
    without: "The explanation is built from the rules.",
  },
];

export default async function AiPage() {
  await requireMember(OFFICE_ROLES);
  const setUp = isAiSetUp();
  const [last, today] = await Promise.all([getLastAiUse(), listAiUseToday()]);
  return (
    <div className="space-y-6">
      <Section
        id="ai-status"
        title="AI on this server"
        action={<Badge variant={setUp ? "success" : "neutral"}>{setUp ? "Set up" : "Not set up"}</Badge>}
      >
        <DetailList
          items={[
            ["Last answer", last.success ? formatDateTime(last.success) : "None recorded"],
            ["Last failure", last.failure ? formatDateTime(last.failure) : "None recorded"],
          ]}
        />
        <p className="border-t px-5 py-4 text-muted-foreground">
          {setUp
            ? "A key is present on the server. This page does not test it, so the last answer is the best sign that it works."
            : "The person who runs the server adds the key there. Everything else in SuryaFlow works without it."}{" "}
          The key is never shown in the app.
        </p>
      </Section>
      <Section id="ai-today" title="Used today" note="Whole company, with a daily limit for each kind">
        {today.length === 0 ? (
          <p className="px-5 py-4 text-muted-foreground">AI has not been used today.</p>
        ) : (
          <DetailList items={today.map((kind) => [kind.label ?? "Other", `${kind.used} of ${kind.per_day}`] as const)} />
        )}
      </Section>
      <Section id="ai-features" title="What uses AI">
        <ul className="divide-y">
          {FEATURES.map((feature) => (
            <li key={feature.name} className="space-y-1 px-5 py-4">
              <h3 className="font-medium">{feature.name}</h3>
              <p>{feature.use}</p>
              <p className="text-muted-foreground">Without AI: {feature.without}</p>
            </li>
          ))}
        </ul>
        <p className="border-t px-5 py-4 text-muted-foreground">
          AI never submits an application, records an official status or promises a subsidy. Reasons for attention come
          from fixed rules, not from AI.
        </p>
      </Section>
    </div>
  );
}
