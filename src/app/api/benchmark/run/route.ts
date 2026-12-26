import { loadDataset } from "@/modules/benchmark/dataset";
import { nextSequenceNo } from "@/modules/benchmark/queries";
import { runCase } from "@/modules/benchmark/run-case";
import { slotFor } from "@/modules/benchmark/schedule";
import { configuredModel } from "@/modules/document-intelligence/configured-model";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

/** Runs the AI on the signed-in participant's next assisted case. Nothing is stored here. */
export async function POST() {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) {
    return Response.json({ error: "Sign in again as an office member." }, { status: 403 });
  }
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ error: "AI reading is not set up on this server, so this case cannot be timed." }, { status: 503 });
  }
  const slot = slotFor(await nextSequenceNo(member.fullName));
  const dataset = await loadDataset();
  const item = dataset.cases.find((candidate) => candidate.code === slot.caseCode);
  if (slot.method !== "assisted" || !item) {
    return Response.json({ error: "The next case is done by hand." }, { status: 409 });
  }
  const model = configuredModel();
  const run = await runCase(model, item, dataset.referenceDate);
  return Response.json({ ...run, model: model.model });
}
