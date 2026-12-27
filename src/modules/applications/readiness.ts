import { formatDate } from "@/lib/format";
import { isUnfinished } from "@/modules/tasks/labels";
import { ACTOR_LABELS, CLOSURE_EVIDENCE_TYPES, isLiveStatus, SOURCE_LABELS, STATUS_LABELS } from "./labels";
import { hasConflict, type ChecklistItem } from "./progress";
import type { ApplicationDetail } from "./queries";

export type Tone = "danger" | "warning" | "neutral";

/** Something that stands in the way, with the place where it is put right. */
export type CaseException = { key: string; tone: Tone; label: string; text: string; action: string; href: string };

export type ReadinessLine = { state: "ready" | "not_ready" | "info"; headline: string; detail: string };

export type NextAction = { title: string; who: string; href: string; action: string };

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

/** Lays out what is recorded about a case. Pure, and it decides nothing: the database holds the rules. */
export function caseReadiness({ application, checklist, team, today }: Input): CaseReadiness {
  const page = `/applications/${application.id}`;
  const stages = application.scheme_versions.scheme_stages;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const nextStage = stages.find((stage) => stage.position > current.position && !stage.is_skippable);
  const personById = new Map(team.map((person) => [person.id, person]));
  const owner = personById.get(application.owner_id);
  const ownerName = owner?.full_name ?? "Former member";
  const nameOf = (id: string | null) => (id ? (personById.get(id)?.full_name ?? "Former member") : "Not assigned");

  const needed = checklist.filter((item) => item.neededNow);
  const verified = needed.filter((item) => item.state === "verified").length;
  const unfinished = application.tasks.filter((task) => isUnfinished(task.status));
  const blocked = unfinished.filter((task) => task.status === "blocked");
  const overdue = unfinished.filter((task) => task.status !== "blocked" && task.due_on !== null && task.due_on < today);
  const arrival = application.events.find((event) => event.to_stage_id === current.id);

  // Added after the entry counts too, because the entry itself can never be edited.
  const hasStageEvidence =
    !current.is_official ||
    !arrival ||
    application.documents.some(
      (document) =>
        document.status !== "rejected" &&
        (document.id === arrival.evidence_document_id ||
          (CLOSURE_EVIDENCE_TYPES.includes(document.document_type) &&
            Date.parse(document.uploaded_at) >= Date.parse(arrival.recorded_at))),
    );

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

  const exceptions: CaseException[] = [];
  const add = (exception: CaseException) => exceptions.push(exception);
  /** The first file of a type in a state, so the link opens that file. */
  const fileLink = (type: string, matches: (document: ApplicationDetail["documents"][number]) => boolean) => {
    const file = application.documents.find((document) => document.document_type === type && matches(document));
    return file ? `${page}/documents?document=${file.id}` : "#documents";
  };

  for (const reason of application.attention) {
    if (reason.kind === "official_deadline") {
      const passed = reason.due_on !== null && reason.due_on < today;
      add({
        key: `limit-${reason.detail}`,
        tone: "danger",
        label: passed ? "Official limit passed" : "Official limit near",
        text: `${reason.detail}${reason.due_on ? `, ${formatDate(reason.due_on)}` : ""}`,
        action: "Record progress",
        href: "#stages",
      });
    }
  }
  for (const document of application.documents.filter(hasConflict)) {
    add({
      key: `conflict-${document.id}`,
      tone: "danger",
      label: "Document problem",
      text: `${document.document_types.label} is verified but has a serious problem`,
      action: "Open the document",
      href: `${page}/documents?document=${document.id}`,
    });
  }
  for (const task of blocked) {
    add({
      key: `blocked-${task.id}`,
      tone: "danger",
      label: "Task blocked",
      text: `${task.title}${task.progress_note ? `: ${task.progress_note}` : ""} (${nameOf(task.assignee_id)})`,
      action: "Open the task",
      href: "#tasks",
    });
  }
  for (const item of needed.filter((entry) => entry.state === "rejected")) {
    add({
      key: `rejected-${item.type}`,
      tone: "danger",
      label: "Rejected document",
      text: `${item.label} needs a new copy`,
      action: "Upload a new copy",
      href: "#documents",
    });
  }
  for (const task of overdue) {
    add({
      key: `overdue-${task.id}`,
      tone: "danger",
      label: "Task overdue",
      text: `${task.title}, due ${formatDate(task.due_on!)} (${nameOf(task.assignee_id)})`,
      action: "Open the task",
      href: "#tasks",
    });
  }
  if (!owner?.is_active) {
    add({
      key: "owner",
      tone: "warning",
      label: "No active owner",
      text: `${ownerName} no longer has access`,
      action: "Choose a new owner",
      href: `${page}/edit`,
    });
  }
  for (const reason of application.attention) {
    if (reason.kind !== "internal_target" && reason.kind !== "inactive") continue;
    const late = reason.kind === "internal_target";
    add({
      key: `${reason.kind}-${reason.detail}`,
      tone: "warning",
      label: late ? "Behind our target" : "No progress",
      text: late && reason.due_on ? `${reason.detail}, ${formatDate(reason.due_on)}` : reason.detail,
      action: "Record progress",
      href: "#stages",
    });
  }
  if (!hasStageEvidence) {
    add({
      key: "evidence",
      tone: "warning",
      label: "Evidence missing",
      text: `Nothing on file proves “${current.label}”`,
      action: "Upload evidence",
      href: "#documents",
    });
  }
  for (const item of needed.filter((entry) => entry.state === "missing")) {
    add({
      key: `missing-${item.type}`,
      tone: "neutral",
      label: "Missing document",
      text: `${item.label}, ${item.fromCustomer ? "from the customer" : "from our team"}`,
      action: "Upload it",
      href: "#documents",
    });
  }
  for (const item of needed.filter((entry) => entry.state === "pending_review")) {
    add({
      key: `review-${item.type}`,
      tone: "neutral",
      label: "To review",
      text: `${item.label} is waiting for a check`,
      action: "Review it",
      href: fileLink(item.type, (document) => document.status === "pending_review"),
    });
  }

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
    const first = exceptions[0];
    if (first) {
      const task = unfinished.find((item) => first.key.endsWith(`-${item.id}`));
      // The office clears a blocked task, so it stays with the owner of the case.
      const who = task && task.status !== "blocked" ? nameOf(task.assignee_id) : ownerName;
      return { title: `${first.label}: ${first.text}`, who, href: first.href, action: first.action };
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
