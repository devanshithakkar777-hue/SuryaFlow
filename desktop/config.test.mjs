import assert from "node:assert/strict";
import { test } from "node:test";
import { isAppUrl, isSafeExternalUrl, parseSettings, settingsProblem } from "./config.mjs";

test("reads only known settings", () => {
  const read = parseSettings('\uFEFF# note\r\nSUPABASE_SECRET_KEY="abc"\r\nNODE_OPTIONS=--inspect\r\nGEMINI_API_KEY=\r\n');
  assert.deepEqual(read, { SUPABASE_SECRET_KEY: "abc" });
});

test("needs the secret key and the same project as the build", () => {
  assert.match(settingsProblem({}, "https://a.supabase.co"), /missing/);
  const other = { SUPABASE_SECRET_KEY: "k", NEXT_PUBLIC_SUPABASE_URL: "https://b.supabase.co" };
  assert.match(settingsProblem(other, "https://a.supabase.co"), /differs/);
  assert.equal(settingsProblem({ SUPABASE_SECRET_KEY: "k" }, "https://a.supabase.co"), null);
});

test("keeps the window on the local app", () => {
  const origin = "http://127.0.0.1:5000";
  assert.equal(isAppUrl(`${origin}/login`, origin), true);
  assert.equal(isAppUrl(`blob:${origin}/1`, origin), true);
  assert.equal(isAppUrl("http://127.0.0.1:5001/", origin), false);
  assert.equal(isAppUrl("http://127.0.0.1:5000@evil.example/", origin), false);
  assert.equal(isAppUrl("https://suryaflow.onrender.com/", origin), false);
});

test("opens only web, mail and phone links outside", () => {
  assert.equal(isSafeExternalUrl("https://example.com"), true);
  assert.equal(isSafeExternalUrl("tel:+919999999999"), true);
  assert.equal(isSafeExternalUrl("file:///C:/Windows/System32/cmd.exe"), false);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
});
