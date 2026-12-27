import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import type { TemplateItem } from "@/modules/tasks/checklist";
import { ChecklistForm, StarterButton } from "@/modules/tasks/components/checklist-form";
import { listChecklists } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Checklists" };

export default async function ChecklistsPage() {
  await requireMember(OFFICE_ROLES);
  const checklists = await listChecklists();
  return (
    <Section id="checklists" title="Field checklists">
      <p className="border-b px-5 py-4 text-muted-foreground">
        Your own working lists for technicians. They are not official requirements, and finishing one is not an approval.
        Changing a list does not affect tasks that already have it.
      </p>
      {checklists.length === 0 && (
        <div className="flex flex-col items-center pb-6">
          <EmptyState icon={ListChecks} title="No checklists yet">
            Write your own below, or start from two examples and change them.
          </EmptyState>
          <StarterButton />
        </div>
      )}
      <div className="divide-y">
        {checklists.map((checklist) => {
          // The database checked the shape when it was saved.
          const items = checklist.items as TemplateItem[];
          return (
            <Disclosure
              key={checklist.id}
              label={`${checklist.name}, ${items.length} ${items.length === 1 ? "item" : "items"}${checklist.is_active ? "" : ", not in use"}`}
            >
              <ChecklistForm checklist={{ ...checklist, items }} />
            </Disclosure>
          );
        })}
        <Disclosure label="Add a checklist">
          <ChecklistForm />
        </Disclosure>
      </div>
    </Section>
  );
}
