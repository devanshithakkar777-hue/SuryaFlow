/**
 * Adds two synthetic applications with documents to the demo installer, so the review screen
 * can be tried without touching the benchmark cases. Run `npm run seed:demo` first.
 * Safe to run again: it skips an application that already exists.
 *
 *   npm run seed:documents
 */
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { loadDataset, readCaseFile } from "../src/modules/benchmark/dataset";
import type { Database } from "../src/lib/supabase/database.types";
import { findMissingUpdates } from "../src/lib/supabase/required-updates";

const env = z
  .object({ NEXT_PUBLIC_SUPABASE_URL: z.url(), SUPABASE_SECRET_KEY: z.string().min(20) })
  .parse(process.env);
const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function must<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  if (data == null) throw new Error("Expected a row");
  return data;
}

async function main() {
  const updates = await findMissingUpdates(db);
  if (updates.length > 0) {
    throw new Error(`Run ${updates.map((file) => `supabase/${file}`).join(", then ")} in the SQL editor first. Nothing was changed.`);
  }
  const owner = must(
    await db.from("profiles").select("id, org_id").eq("email", "owner@demo.suryaflow.test").maybeSingle(),
  );
  const stage = must(
    await db.from("scheme_stages").select("id, scheme_version_id").eq("code", "onboarded").limit(1).single(),
  );
  const { demo } = await loadDataset();
  for (const [index, item] of demo.entries()) {
    const { record } = item;
    const existing = await db
      .from("applications")
      .select("id")
      .eq("org_id", owner.org_id)
      .eq("consumer_number", record.consumerNumber)
      .limit(1);
    if (must(existing).length > 0) {
      console.log(`${record.customerName}: already there`);
      continue;
    }
    // Everything is uploaded before any row is written, so a failed upload leaves no half-made case.
    const applicationId = randomUUID();
    const documents = [];
    for (const { type, file } of item.documents) {
      const { bytes, mimeType } = await readCaseFile(file);
      const id = randomUUID();
      const extension = file.split(".").at(-1);
      const path = `${owner.org_id}/${applicationId}/${id}.${extension}`;
      must(await db.storage.from("documents").upload(path, bytes, { contentType: mimeType }));
      documents.push({
        id,
        org_id: owner.org_id,
        application_id: applicationId,
        document_type: type,
        storage_path: path,
        original_name: `${type}.${extension}`,
        mime_type: mimeType,
        size_bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        uploaded_by: owner.id,
      });
    }
    const customer = must(
      await db
        .from("customers")
        .insert({ org_id: owner.org_id, full_name: record.customerName, phone: `900000010${index}`, created_by: owner.id })
        .select("id")
        .single(),
    );
    const address = item.documents.find((document) => document.type === "electricity_bill")?.fields?.service_address ?? "";
    must(
      await db
        .from("applications")
        .insert({
          id: applicationId,
          org_id: owner.org_id,
          customer_id: customer.id,
          scheme_version_id: stage.scheme_version_id,
          current_stage_id: stage.id,
          utility_code: record.utilityCode,
          consumer_number: record.consumerNumber,
          site_address: address.replace(/,[^,]*$/, ""),
          site_city: address.split(",").at(-1)!.replace(/\d+/g, "").trim(),
          site_pincode: record.sitePincode,
          capacity_kwp: 3.24,
          owner_id: owner.id,
          created_by: owner.id,
        })
        .select("id")
        .single(),
    );
    must(
      await db
        .from("stage_events")
        .insert({
          org_id: owner.org_id,
          application_id: applicationId,
          kind: "advance",
          to_stage_id: stage.id,
          occurred_on: new Date().toISOString().slice(0, 10),
          source: "internal",
          recorded_by: owner.id,
        })
        .select("id"),
    );
    must(await db.from("documents").insert(documents).select("id"));
    console.log(`${record.customerName}: ${documents.length} documents added`);
  }
}

main().catch((error: unknown) => {
  console.error("Seeding documents failed:", error);
  process.exitCode = 1;
});
