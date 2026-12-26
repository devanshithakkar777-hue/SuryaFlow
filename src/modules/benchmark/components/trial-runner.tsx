"use client";
/* eslint-disable @next/next/no-img-element -- local object URLs */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DOCUMENT_LABELS, FIELD_LABELS } from "@/modules/document-intelligence/checks";
import { postForResult } from "@/modules/document-intelligence/components/post";
import { FIELDS_BY_TYPE, type ExtractableType } from "@/modules/document-intelligence/extraction-contract";
import { submitTrial, type TrialInput } from "../actions";
import { describeProblem, PROBLEM_CHECKLIST } from "../problems";
import type { CaseRun } from "../run-case";
import { FAMILIARITY, ROUND_LENGTH, type Slot } from "../schedule";
import type { CaseScore, Submission } from "../scoring";

type Props = {
  slot: Slot;
  record: { customerName: string; consumerNumber: string; utilityName: string; sitePincode: string };
  documents: ExtractableType[];
  referenceDate: string;
};
type LoadedFile = { type: ExtractableType; url: string; isPdf: boolean };
type AiRun = CaseRun & { model: string };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function TrialRunner(props: Props) {
  // Saving refreshes the page's data, which then describes the next case. This one stays put.
  const [{ slot, record, documents, referenceDate }] = useState(props);
  const assisted = slot.method === "assisted";
  const [phase, setPhase] = useState<"ready" | "reading" | "working" | "saving" | "done">("ready");
  const [files, setFiles] = useState<LoadedFile[] | null>(null);
  const [familiarity, setFamiliarity] = useState<TrialInput["familiarity"] | "">("");
  const [ai, setAi] = useState<AiRun | null>(null);
  const [fields, setFields] = useState<Submission["fields"]>({});
  const [findings, setFindings] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: CaseScore; humanMs: number; aiMs: number } | null>(null);
  const failedReads = ai?.documents.filter((document) => document.error) ?? [];
  // Set at Start, when review begins, and at the first Submit, so a failed save costs no time.
  const clock = useRef({ startedAt: "", clickedAt: 0, aiMs: 0, workFrom: 0, humanMs: null as number | null });

  // Files are loaded before the clock starts, so the network is not part of the result.
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    Promise.all(
      documents.map(async (type) => {
        const response = await fetch(`/api/benchmark/files/${slot.caseCode}/${type}`);
        if (!response.ok || response.redirected) throw new Error("File not available");
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        urls.push(url);
        return { type, url, isPdf: blob.type === "application/pdf" };
      }),
    )
      .then((loaded) => !cancelled && setFiles(loaded))
      .catch(() => !cancelled && setError("The documents could not be loaded. Reload the page."));
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [documents, slot.caseCode]);

  async function start() {
    setError(null);
    clock.current.startedAt = new Date().toISOString();
    clock.current.clickedAt = performance.now();
    if (assisted) {
      setPhase("reading");
      const run = await postForResult<AiRun>("/api/benchmark/run");
      if (!run.ok) {
        setPhase("ready");
        return setError(run.error);
      }
      setAi(run.data);
      setFields(run.data.submission.fields);
      setFindings(new Set(run.data.submission.findings));
      clock.current.aiMs = Math.round(performance.now() - clock.current.clickedAt);
    }
    clock.current.workFrom = performance.now();
    setPhase("working");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!familiarity) return;
    clock.current.humanMs ??= Math.round(performance.now() - clock.current.workFrom);
    const { humanMs, aiMs, startedAt } = clock.current;
    setPhase("saving");
    setError(null);
    const saved = await submitTrial({
      sequenceNo: slot.sequenceNo,
      familiarity,
      startedAt,
      humanMs,
      final: { fields, findings: [...findings] },
      ai: ai && { submission: ai.submission, ms: aiMs, costUsd: ai.costUsd, model: ai.model, failedDocuments: failedReads.length },
    } satisfies TrialInput).catch(() => ({ error: "The server could not be reached. Submit again; the recorded time does not change." }));
    if ("error" in saved) {
      setError(saved.error);
      return setPhase("working");
    }
    setResult({ score: saved.score, humanMs, aiMs });
    setPhase("done");
  }

  const failure = error && (
    <p role="alert" className="text-destructive">
      {error}
    </p>
  );

  if (phase === "ready" || phase === "reading") {
    return (
      <Section
        id="instructions"
        title={assisted ? "This case is done with AI help" : "This case is done by hand"}
        note={`Case ${((slot.sequenceNo - 1) % ROUND_LENGTH) + 1} of ${ROUND_LENGTH}, round ${slot.round}`}
      >
        <div className="max-w-2xl space-y-4 px-4 py-4">
          <p>
            {assisted
              ? "The AI reads the documents first. Then compare every value with the document, correct what is wrong, and check the marked problems."
              : "Type every value from the documents and mark each problem you find."}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Treat today as {referenceDate}. Type dates as YYYY-MM-DD.</li>
            <li>Leave a value empty if it is not on the document, and mark it as missing. If the document is the wrong kind, leave all its values empty.</li>
            <li>Word order, titles, and the endings bhai and ben do not make a name different.</li>
            <li>An IFSC has 11 characters: four letters, a zero, then six letters or digits.</li>
            <li>Work at your normal speed without a break. The clock runs until you submit.</li>
          </ul>
          <div className="space-y-1.5">
            <Label htmlFor="familiarity">How well do you know these documents?</Label>
            <select
              id="familiarity"
              value={familiarity}
              onChange={(event) => setFamiliarity(event.target.value as typeof familiarity)}
              className="h-9 rounded-md border border-input bg-card px-2 text-sm"
            >
              <option value="">Choose one</option>
              {FAMILIARITY.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </div>
          <Button onClick={start} disabled={!files || !familiarity || phase === "reading"}>
            {phase === "reading" ? "AI is reading…" : files ? "Start the clock" : "Loading documents…"}
          </Button>
          {failure}
        </div>
      </Section>
    );
  }

  if (phase === "done" && result) {
    const wrong = result.score.fields.filter((field) => !field.correct);
    return (
      <Section id="result" title="Saved">
        <div className="space-y-4 px-4 py-4">
          <p>
            {assisted
              ? `AI ${seconds(result.aiMs)}, your review ${seconds(result.humanMs)}, together ${seconds(result.aiMs + result.humanMs)}.`
              : `Your time was ${seconds(result.humanMs)}.`}{" "}
            {result.score.fields.length - wrong.length} of {result.score.fields.length} values were correct.
          </p>
          {wrong.length > 0 && (
            <ul className="list-disc pl-5">
              {wrong.map((field) => (
                <li key={`${field.document}.${field.field}`}>
                  {FIELD_LABELS[field.field as keyof typeof FIELD_LABELS]}: “{field.actual ?? "empty"}”, but the document shows “
                  {field.expected ?? "nothing"}”
                </li>
              ))}
            </ul>
          )}
          {result.score.missed.length > 0 && <p>Problems missed: {result.score.missed.map(describeProblem).join("; ")}.</p>}
          {result.score.incorrect.length > 0 && (
            <p>Marked, but not a problem: {result.score.incorrect.map(describeProblem).join("; ")}.</p>
          )}
          <div className="flex gap-2">
            {/* A full page load, so the next case starts from nothing. */}
            <Button asChild>
              <a href="/evaluation/trial">Next case</a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/evaluation">See results</Link>
            </Button>
          </div>
        </div>
      </Section>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Section id="record" title="Application record">
        <dl className="flex flex-wrap gap-x-8 gap-y-2 px-4 py-3">
          {[
            ["Customer", record.customerName],
            ["Consumer number", record.consumerNumber],
            ["Electricity company", record.utilityName],
            ["Site PIN code", record.sitePincode],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      {failedReads.length > 0 && (
        <p role="alert" className="rounded-md bg-warning-surface px-4 py-3 text-warning">
          The AI could not read: {failedReads.map((document) => DOCUMENT_LABELS[document.type as ExtractableType]).join(", ")}. Type those values.
        </p>
      )}
      {PROBLEM_CHECKLIST.map(({ type, label, problems }) => {
        const file = files?.find((candidate) => candidate.type === type);
        return (
          <Section key={type} id={type} title={label} note={file ? undefined : "No file for this document"}>
            <div className="grid gap-5 p-4 xl:grid-cols-2">
              <div>
                {file &&
                  (file.isPdf ? (
                    <iframe src={file.url} title={label} className="h-[32rem] w-full rounded-sm border" />
                  ) : (
                    <img src={file.url} alt={label} className="w-full rounded-sm border" />
                  ))}
              </div>
              <div className="space-y-4">
                {file &&
                  FIELDS_BY_TYPE[type].map((field) => {
                    const id = `${type}.${field}`;
                    return (
                      <div key={field} className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Label htmlFor={id}>{FIELD_LABELS[field]}</Label>
                          {ai?.attention[id]?.map((reason) => (
                            <Badge key={reason} variant="warning">
                              {reason}
                            </Badge>
                          ))}
                        </div>
                        <Input
                          id={id}
                          autoComplete="off"
                          value={fields[type]?.[field] ?? ""}
                          onChange={(event) =>
                            setFields((current) => ({
                              ...current,
                              [type]: { ...current[type], [field]: event.target.value },
                            }))
                          }
                        />
                      </div>
                    );
                  })}
                <fieldset className="space-y-1.5">
                  <legend className="mb-1.5 font-medium">Problems</legend>
                  {problems.map((problem) => (
                    <label key={problem.id} className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-1 accent-primary"
                        checked={findings.has(problem.id)}
                        onChange={() => setFindings((current) => current.symmetricDifference(new Set([problem.id])))}
                      />
                      <span>
                        {problem.label}
                        {ai?.findings
                          .filter((finding) => `${finding.code}:${finding.documentType}` === problem.id)
                          .map((finding) => (
                            <span key={finding.message} className="block text-xs text-muted-foreground">
                              {finding.message}
                            </span>
                          ))}
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>
            </div>
          </Section>
        );
      })}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={phase === "saving"}>
          {phase === "saving" ? "Saving…" : "Submit and stop the clock"}
        </Button>
        {failure}
      </div>
    </form>
  );
}
