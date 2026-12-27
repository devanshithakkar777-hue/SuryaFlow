/** "Documents to review" is one figure: the list, its counts, the Overview and Analytics must agree. Local Supabase only. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => session.client }));

import { countDocuments, listDocuments, type DocumentFilters } from "@/modules/document-intelligence/list";
import { getCurrentCounts } from "@/modules/metrics/queries";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("These tests only run against a local Supabase.");
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: SupabaseClient<Database> = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const everything: DocumentFilters = { search: "", review: "current", processing: "", type: "", ownerId: "", needsAttention: false, page: 1 };
const applications = {} as Record<"open" | "on_hold" | "withdrawn", string>;

beforeAll(async () => {
  const org = await admin.from("organisations").insert({ name: `Counts ${run}` }).select("id").single().throwOnError();
  const orgId = org.data.id;
  const email = `counts-${run}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "local-test-password", email_confirm: true });
  if (error) throw error;
  const ownerId = data.user.id;
  await admin.from("profiles").insert({ id: ownerId, org_id: orgId, full_name: "Counts owner", email, role: "owner" }).throwOnError();
  const customer = await admin
    .from("customers").insert({ org_id: orgId, full_name: "Counts customer", phone: "9876543210" }).select("id").single().throwOnError();
  const stage = await admin.from("scheme_stages").select("id, scheme_version_id").order("position").limit(1).single().throwOnError();
  for (const [index, status] of (["open", "on_hold", "withdrawn"] as const).entries()) {
    const id = (applications[status] = randomUUID());
    await admin.from("applications").insert({
      id, org_id: orgId, customer_id: customer.data.id, scheme_version_id: stage.data.scheme_version_id, current_stage_id: stage.data.id,
      utility_code: "MGVCL", consumer_number: `${run}-${index}`, site_address: "1 Test Road", site_city: "Anand", site_pincode: "388001",
      capacity_kwp: 3, owner_id: ownerId, status,
    }).throwOnError();
    const document = randomUUID();
    await admin.from("documents").insert({
      id: document, org_id: orgId, application_id: id, document_type: "bank_proof", storage_path: `test/${document}`,
      original_name: "test.pdf", mime_type: "application/pdf", size_bytes: 10, sha256: document.replaceAll("-", "").padEnd(64, "0"), uploaded_by: ownerId,
    }).throwOnError();
  }
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const signIn = await client.auth.signInWithPassword({ email, password: "local-test-password" });
  if (signIn.error) throw signIn.error;
  session.client = client;
});

describe("documents to review", () => {
  it("is the same figure on the Documents page, the Overview and Analytics, without closed applications", async () => {
    const list = await listDocuments({ ...everything, review: "pending_review" });
    expect(list.documents.map((row) => row.application_id).sort()).toEqual([applications.open, applications.on_hold].sort());
    expect(list.total).toBe(2);
    expect((await countDocuments()).toReview).toBe(2);
    expect((await getCurrentCounts()).documentsToReview).toBe(2);
  });

  it("still finds the documents of a closed application when looking something up", async () => {
    const list = await listDocuments(everything);
    expect(list.documents.map((row) => row.application_id)).toContain(applications.withdrawn);
    expect(list.total).toBe(3);
  });
});
