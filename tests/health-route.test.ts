/** The open address for the uptime monitor, and the proxy rule that leaves it open. */
import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { beforeEach, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ limit: () => ({ abortSignal: query }) }) }),
  }),
}));

import { GET } from "@/app/api/health/route";
import { config } from "@/proxy";

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));

it("says ok and nothing else when the database answers", async () => {
  query.mockResolvedValue({ data: [{ code: "private" }], error: null });
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

it("fails without details when the database does not answer", async () => {
  query.mockResolvedValueOnce({ data: null, error: { message: "secret detail" } });
  query.mockRejectedValueOnce(new Error("secret detail"));
  for (let i = 0; i < 2; i++) {
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
  }
});

it("leaves only the health address open", () => {
  const guarded = (url: string) => doesProxyMatch({ config, url });
  expect(guarded("/api/health")).toBe(false);
  for (const url of ["/", "/api/health/more", "/api/healthy", "/api/copilot", "/applications"])
    expect(guarded(url)).toBe(true);
});
