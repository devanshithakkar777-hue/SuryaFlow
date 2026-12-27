/**
 * What the browser is told on every request: how to keep the session cookie, and which scripts may
 * run. Uses the real proxy with a real session from the local Supabase stack.
 */
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { contentSecurityPolicy } from "@/lib/content-security";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", {
  auth: { autoRefreshToken: false, persistSession: false },
});

let userId = "";
let session: { name: string; value: string }[] = [];

beforeAll(async () => {
  const account = { email: `session-${randomUUID()}@test.suryaflow.test`, password: randomBytes(18).toString("base64url") };
  const created = await admin.auth.admin.createUser({ ...account, email_confirm: true });
  if (created.error) throw created.error;
  userId = created.data.user.id;
  const client = createServerClient(url, publicKey, {
    cookies: {
      getAll: () => session,
      setAll: (cookies) => void (session = cookies.map(({ name, value }) => ({ name, value }))),
    },
  });
  const { error } = await client.auth.signInWithPassword(account);
  if (error) throw error;
});
afterAll(async () => void (await admin.auth.admin.deleteUser(userId)));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** The cookie options depend on the mode the server starts in, so the proxy is loaded afresh. */
async function visit(mode: "production" | "development", path: string, cookies = session) {
  vi.stubEnv("NODE_ENV", mode);
  vi.resetModules();
  const { proxy } = await import("@/proxy");
  const cookie = cookies.map(({ name, value }) => `${name}=${value}`).join("; ");
  return proxy(new NextRequest(`https://app.example${path}`, { headers: cookie ? { cookie } : {} }));
}

/** The same session with an access token that has run out, so the proxy has to renew it. */
function expired() {
  const text = session.map(({ value }) => value).join("").replace(/^base64-/, "");
  const value = JSON.parse(Buffer.from(text, "base64url").toString());
  value.expires_at = Math.floor(Date.now() / 1000) - 60;
  const name = session[0].name.replace(/\.\d+$/, "");
  return [{ name, value: `base64-${Buffer.from(JSON.stringify(value)).toString("base64url")}` }];
}

describe("the session cookie", () => {
  it.each([
    ["production", true],
    ["development", false],
  ] as const)("is hidden from page scripts and limited to this site in %s", async (mode, secure) => {
    const response = await visit(mode, "/overview", expired());
    const renewed = response.cookies.getAll().filter(({ name, value }) => name.includes("-auth-token") && value);
    expect(renewed.length).toBeGreaterThan(0);
    for (const cookie of renewed) {
      expect(cookie.httpOnly).toBe(true);
      expect(cookie.sameSite).toBe("lax");
      expect(cookie.path).toBe("/");
      expect(cookie.secure ?? false).toBe(secure);
    }
    // A renewed session must not lose the script policy.
    expect(response.headers.get("content-security-policy")).toContain("'nonce-");
  });
});

describe("the script policy", () => {
  it("has a new nonce for each request, and gives the page the same one", async () => {
    const [first, second] = [await visit("production", "/overview"), await visit("production", "/overview")];
    const policy = first.headers.get("content-security-policy");
    expect(policy).toMatch(/script-src 'self' 'nonce-[\w+/=]{20,}' 'strict-dynamic';/);
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
    expect(second.headers.get("content-security-policy")).not.toBe(policy);
  });

  it("covers the sign-in page, and still sends a signed-out visitor there", async () => {
    expect((await visit("production", "/login", [])).headers.get("content-security-policy")).toContain("'nonce-");
    const refused = await visit("production", "/customers", []);
    expect(refused.status).toBe(307);
    expect(refused.headers.get("location")).toBe("https://app.example/login");
  });

  it("allows inline scripts and eval nowhere in production", () => {
    const policy = contentSecurityPolicy({ nonce: "abc", supabaseUrl: "https://files.example/path", dev: false });
    const scripts = policy.split("; ").find((rule) => rule.startsWith("script-src"));
    expect(scripts).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).toContain("frame-src 'self' blob: https://files.example;");
    expect(policy).toContain("frame-ancestors 'none'");
  });
});
