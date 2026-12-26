import { describe, expect, it } from "vitest";
import type { DocumentModel, ModelReply } from "@/modules/document-intelligence/model";
import { extractDocument } from "@/modules/document-intelligence/pipeline";
import { RESPONSE_SCHEMA } from "@/modules/document-intelligence/prompt";

const file = { bytes: new Uint8Array([1]), mimeType: "image/png" };
const good = JSON.stringify({ detected_type: "bank_proof", type_confidence: "high", legibility: "clear", fields: [], observations: [] });
const reply = (text: string): ModelReply => ({ text, inputTokens: 100, outputTokens: 10 });

/** A stand-in for the provider: plays the given answers in order. */
function scripted(...steps: (ModelReply | Error)[]) {
  let calls = 0;
  const model: DocumentModel = {
    provider: "test",
    model: "gemini-3.5-flash-lite",
    async read() {
      const step = steps[calls++];
      if (step instanceof Error) throw step;
      return step;
    },
  };
  return { model, calls: () => calls };
}
const httpError = (status: number, body = "") => Object.assign(new Error("failed"), { status, body });
const fast = { retryDelaysMs: [1, 1] };

describe("extractDocument", () => {
  it("asks again after an unusable answer and counts the tokens of both", async () => {
    const outcome = await extractDocument(scripted(reply("{ cut off"), reply(good)).model, file, fast);
    expect(outcome).toMatchObject({ ok: true, detectedType: "bank_proof", usage: { attempts: 2, inputTokens: 200 } });
  });

  it("gives up after two unusable answers without returning partial data", async () => {
    const outcome = await extractDocument(scripted(reply(""), reply('{"fields":[]}'), reply(good)).model, file, fast);
    expect(outcome).toMatchObject({ ok: false, error: { code: "invalid_output" }, usage: { attempts: 2 } });
    expect(outcome).not.toHaveProperty("fields");
  });

  it("retries a busy service, then reports it", async () => {
    const recovered = await extractDocument(scripted(httpError(429), httpError(503), reply(good)).model, file, fast);
    expect(recovered.ok).toBe(true);
    const busy = await extractDocument(scripted(httpError(429), httpError(429), httpError(429)).model, file, fast);
    expect(busy).toMatchObject({ ok: false, error: { code: "rate_limited" }, usage: { attempts: 3 } });
  });

  it("does not retry a rejected key or a refused file", async () => {
    for (const [error, code] of [
      [httpError(403), "key_rejected"],
      [httpError(400, '{"reason": "API_KEY_INVALID"}'), "key_rejected"],
      [httpError(400), "request_refused"],
    ] as const) {
      const provider = scripted(error, reply(good));
      expect(await extractDocument(provider.model, file, fast)).toMatchObject({ ok: false, error: { code } });
      expect(provider.calls()).toBe(1);
    }
  });

  it("stops at the time limit", async () => {
    const model: DocumentModel = {
      provider: "test",
      model: "unknown",
      read: (_file, signal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
    };
    expect(await extractDocument(model, file, { timeoutMs: 20 })).toMatchObject({ ok: false, error: { code: "timeout" } });
  });
});

describe("response schema", () => {
  it("uses only what Gemini supports", () => {
    const text = JSON.stringify(RESPONSE_SCHEMA);
    expect(text).not.toContain("anyOf");
    expect(text).not.toContain("$schema");
    expect(text).toContain('"type":["string","null"]');
  });
});
