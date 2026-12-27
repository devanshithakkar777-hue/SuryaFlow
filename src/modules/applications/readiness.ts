import { formatDate } from "@/lib/format";
import { assessCase, type Condition } from "@/modules/monitoring/rules";
import { isUnfinished } from "@/modules/tasks/labels";
import { ACTOR_LABELS, isLiveStatus, SOURCE_LABELS, STATUS_LABELS } from "./labels";
import type { ChecklistItem } from "./progress";
import type { ApplicationDetail } from "./queries";

export type Tone = "danger" | "warning" | "neutral";

/** Something that stands in the way, with the place where it is put right. */
export type CaseException = {
  key: string;
  tone: Tone;
  label: string;
  text: string;
  who: string;
  /** Someone has seen it and will look again. It stays listed. */
  acknowledged: Condition["acknowledged"];
  action: string;
  href: string;
};

export type ReadinessLine = { state: "ready" | "not_ready" | "info"; headline: string; detail: string };

export type NextAction = { title: string; detail?: string; who: string; href: string; action: string };

export type CaseReadiness = {
  /** Three separate answers. They are never added up into one score. */
  documents: ReadinessLine;
  work: ReadinessLine;
  official: ReadinessLine;
  exceptions: CaseException[];
  next: NextAction | null;
};

type Input = {
  application: ApplicationDetail;
  checklist: ChecklistItem[];
  /** Everyone, including people who have left. */
  team: { id: string; full_name: string; is_active: boolean }[];
  today: string;
};

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Red needs someone now, amber soon. Paperwork that is simply still to come stays plain. */
function toneOf({ state, code }: Condition): Tone {
  if (state === "blocked" || code === "official_deadline" || code === "overdue_task") return "danger";
  return code === "missing_document" || code === "unverified_document" ? "neutral" : "warning";
}

/** Links to the case page itself go to the part where the work is done. */
function linkFrom(page: string, href: string): string {
  if (href === page) return "#stages";
  return href.startsWith(`${page}#`) ? href.slice(page.length) : href;
}

/** Lays out what is recorded about a case. Pure, and it decides nothing: the database holds the rules. */
export function caseReadiness({ application, checklist, team, today }: Input): CaseReadiness {
  const page = `/applications/${application.id}`;
  const stages = application.scheme_versions.scheme_stages;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const nextStage = stages.find((stage) => stage.position > current.position && !stage.is_skippable);
  const personById = new Map(team.map((person) => [person.id, person]));
  const owner = personById.get(application.owner_id);
  const ownerName = owner?.full_name ?? "Former member";

  const needed = checklist.filter((item) => item.neededNow);
  const verified = needed.filter((item) => item.state === "verified").length;
  const unfinished = application.tasks.filter((task) => isUnfinished(task.status));
  const blocked = unfinished.filter((task) => task.status === "blocked");
  const overdue = unfinished.filter((task) => task.status !== "blocked" && task.due_on !== null && task.due_on < today);
  const arrival = application.events.find((event) => event.to_stage_id === current.id);

  const documents: ReadinessLine =
    needed.length === 0
      ? { state: "ready", headline: "None needed yet", detail: "No document is required for the next stage." }
      : {
          state: verified === needed.length ? "ready" : "not_ready",
          headline: `${verified} of ${needed.length} verified`,
          detail: nextStage ? `Needed for “${nextStage.label}”` : `Needed for “${current.label}”`,
        };
  const official: ReadinessLine = {
    state: "info",
    headline: current.is_official ? current.label : `Not recorded beyond our own stage “${current.label}”`,
    detail: arrival
      ? `${SOURCE_LABELS[arrival.source]}, ${formatDate(arrival.occurred_on)}. Recorded by ${arrival.profiles.full_name}.`
      : "No entry with a date yet.",
  };
  const lastOfficial = application.events.find((event) =>
    stages.some((stage) => stage.id === event.to_stage_id && stage.is_official && stage.position <= current.position),
  );
  if (!current.is_official) {
    const stage = stages.find((item) => item.id === lastOfficial?.to_stage_id);
    official.headline = stage ? stage.label : "None recorded yet";
    official.detail =
      stage && lastOfficial
        ? `${SOURCE_LABELS[lastOfficial.source]}, ${formatDate(lastOfficial.occurred_on)}. Recorded by ${lastOfficial.profiles.full_name}.`
        : "Staff record it from the portal or a DISCOM letter.";
  }

  if (!isLiveStatus(application.status) || application.status === "on_hold") {
    const status = STATUS_LABELS[application.status];
    const onHold = application.status === "on_hold";
    return {
      documents,
      official,
      work: {
        state: "info",
        headline: status,
        detail: onHold ? "Reminders are paused until it is opened again." : "No work is expected on this case.",
      },
      exceptions: [],
      next: onHold
        ? {
            title: `On hold: ${application.status_reason ?? "no reason recorded"}`,
            who: ownerName,
            href: "#status",
            action: "Change status",
          }
        : null,
    };
  }

  // Which problems count, their wording and what to do come from the monitoring rules.
  const { conditions } = assessCase(application.attention, { applicationId: application.id, today });
  const exceptions = conditions.map((condition): CaseException => ({
    key: condition.key,
    tone: toneOf(condition),
    label: condition.label,
    text: condition.text,
    who: condition.responsible?.name ?? ownerName,
    acknowledged: condition.acknowledged,
    action: condition.action.label,
    href: linkFrom(page, condition.action.href),
  }));

  const problems = [
    blocked.length > 0 && `${blocked.length} blocked`,
    overdue.length > 0 && `${overdue.length} overdue`,
  ].filter(Boolean);
  const work: ReadinessLine = {
    state: problems.length > 0 || !owner?.is_active ? "not_ready" : "ready",
    headline:
      problems.length > 0
        ? `Tasks: ${problems.join(", ")}`
        : owner?.is_active
          ? "Nothing is blocking the work"
          : "No active owner",
    detail: unfinished.length > 0 ? plural(unfinished.length, "open task") : "No open tasks",
  };

  return { documents, work, official, exceptions, next: nextAction() };

  function nextAction(): NextAction | null {
    const first = exceptions.find((exception) => !exception.acknowledged);
    if (first) {
      return { title: first.action, detail: `${first.label}: ${first.text}`, who: first.who, href: first.href, action: "Go there" };
    }
    if (!nextStage) {
      return { title: "Every stage is recorded. Close the case when all work is done.", who: ownerName, href: "#status", action: "Change status" };
    }
    const waiting = nextStage.actor !== "installer";
    return {
      title: waiting
        ? `Waiting for the ${nextStage.actor === "discom" ? "DISCOM" : ACTOR_LABELS[nextStage.actor].toLowerCase()}: ${nextStage.label}`
        : nextStage.label,
      who: waiting ? `${ownerName} follows up` : ownerName,
      href: "#stages",
      action: waiting ? "Record it when it happens" : "Record it when done",
    };
  }
}
