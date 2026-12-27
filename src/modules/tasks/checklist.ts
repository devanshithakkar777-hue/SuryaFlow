import { SECTION_LABELS } from "./labels";

export type ChecklistSection = keyof typeof SECTION_LABELS;
export type TemplateItem = { section: ChecklistSection; label: string; required: boolean };

export const SECTIONS = Object.keys(SECTION_LABELS) as ChecklistSection[];
const OPTIONAL = /\s*\(optional\)$/i;

/** Turns one section's text into items: one per line, required unless it ends with "(optional)". */
export function parseItems(section: ChecklistSection, text: string): TemplateItem[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ section, label: line.replace(OPTIONAL, ""), required: !OPTIONAL.test(line) }));
}

export function formatItems(items: TemplateItem[], section: ChecklistSection): string {
  return items
    .filter((item) => item.section === section)
    .map((item) => item.label + (item.required ? "" : " (optional)"))
    .join("\n");
}

const starter = (name: string, sections: Partial<Record<ChecklistSection, string>>) => ({
  name,
  items: SECTIONS.flatMap((section) => parseItems(section, sections[section] ?? "")),
});

/** Examples to start from. They are our assumption about how an installer works, not official requirements. */
export const STARTER_CHECKLISTS = [
  starter("Installation", {
    site_preparation: "Roof is clear and safe to work on\nMaterial matches the planned system size",
    installation: "Structure fixed and tightened\nPanels mounted and connected\nInverter mounted\nEarthing connected",
    quality_review: "Cables tied and protected\nSystem switched on and checked\nSite left clean (optional)",
    evidence: "Photo of the finished panels uploaded",
    handover: "Customer shown how to switch the system off",
  }),
  starter("Inspection visit", {
    site_preparation: "Customer told about the visit",
    quality_review: "Panels, inverter and earthing looked over\nAnything to fix written in the note",
    evidence: "Photo of the site uploaded (optional)",
  }),
];
