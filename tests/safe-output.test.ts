import { describe, expect, it } from "vitest";
import { isDocumentPath } from "@/lib/document-path";
import { errorSummary } from "@/lib/error-summary";

const ORG = "40007f4b-ab0b-4fe8-acc4-01654973da24";
const CASE = "d5d8545d-b5d4-4e1c-8857-8f3b35365ebb";
const FILE = "dd370d63-8a2d-49b0-94bc-337b3cc88720";

describe("storage paths used with the server key", () => {
  it("accepts the paths the app and the seeds write", () => {
    for (const extension of ["pdf", "jpg", "png", "webp"]) {
      expect(isDocumentPath(`${ORG}/${CASE}/${FILE}.${extension}`)).toBe(true);
    }
  });

  it("refuses a path that leaves its own folder", () => {
    for (const path of [
      `${ORG}/${CASE}/../../${CASE}/${ORG}/${FILE}.pdf`,
      `${ORG}/${CASE}/%2e%2e/%2e%2e/${CASE}/${ORG}/${FILE}.pdf`,
      `${ORG}/${CASE}/${FILE}.pdf?download`,
      `${ORG}/${CASE}/${FILE}.pdf\n`,
      `/${ORG}/${CASE}/${FILE}.pdf`,
      `${ORG}/${CASE}/${FILE}.html`,
      "",
    ]) {
      expect(isDocumentPath(path), path).toBe(false);
    }
  });
});

describe("error lines in the server log", () => {
  it("names the provider's reason without the request, the response or the row", () => {
    const provider = Object.assign(new Error("400 API error"), {
      status: 400,
      body: '{"error":{"details":[{"reason": "API_KEY_INVALID"}],"message":"private text"}}',
      request: { data: "document bytes" },
    });
    const outer = new Error("Could not save", {
      cause: { code: "23514", message: "violates check", details: "Failing row contains (Asha Patel)" },
    });
    expect(errorSummary(provider)).toBe("Error 400 API_KEY_INVALID 400 API error");
    expect(errorSummary(outer)).toBe("Error Could not save; caused by 23514 violates check");
    expect(errorSummary(undefined)).toBe("undefined");
  });
});
