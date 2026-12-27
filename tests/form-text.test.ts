import { describe, expect, it } from "vitest";
import { typedText } from "@/lib/use-form-action";

describe("text kept after a lost connection", () => {
  it("keeps what was typed or chosen, but never passwords or files", () => {
    const form = new FormData();
    form.set("note", "Roof is wet");
    form.set("outcome", "follow_up");
    form.set("currentPassword", "secret one");
    form.set("password", "secret two");
    form.set("photo", new File(["x"], "roof.jpg"));
    expect(typedText(form)).toEqual({ note: "Roof is wet", outcome: "follow_up" });
  });
});
