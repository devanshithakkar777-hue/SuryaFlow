import { describe, expect, it } from "vitest";
import { limitFetch } from "../src/lib/supabase/limit-fetch";

describe("limitFetch", () => {
  it("runs no more than the limit at once, and runs them all, also after a failure", async () => {
    let running = 0;
    let most = 0;
    const send = (async (input) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((done) => setTimeout(done, 5));
      running -= 1;
      if (String(input) === "2") throw new Error("network");
      return new Response(String(input));
    }) as typeof fetch;
    const limited = limitFetch(3, send);

    const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => limited(String(i))));

    expect(most).toBe(3);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(9);
  });
});
