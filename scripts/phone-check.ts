/**
 * Measures every technician page in a real browser at three phone widths: nothing scrolls sideways,
 * every control is at least 44 px high, and the main action is visible above the navigation.
 * Start the local database, run `npm run seed:demo`, start the app, then:
 *
 *   npx tsx --env-file=.env.local scripts/phone-check.ts
 *
 * It only opens pages and changes nothing. SMOKE_URL and SMOKE_BROWSER work as in smoke-test.ts.
 */
import { chromium } from "playwright-core";

const APP = process.env.SMOKE_URL ?? "http://localhost:3000";
if (!["127.0.0.1", "localhost"].includes(new URL(APP).hostname)) {
  throw new Error("The phone check only runs against a local app.");
}
const WIDTHS = [360, 390, 430];
const SMALLEST = 44;

/** Runs inside the page. Returns what is wrong, in words. */
function measure(smallest: number): string[] {
  const problems: string[] = [];
  const sideways = document.documentElement.scrollWidth - window.innerWidth;
  if (sideways > 0) problems.push(`scrolls ${sideways} px sideways`);
  for (const control of document.querySelectorAll<HTMLElement>("main a, main button, main summary, main input, main select, main textarea, nav a")) {
    const box = control.getBoundingClientRect();
    if (box.height === 0 || !control.checkVisibility()) continue;
    // A radio button or checkbox is pressed through its label, and skip links only show with a keyboard.
    const target = control.matches("[type=radio], [type=checkbox]") ? (control.closest("label") ?? control) : control;
    const height = Math.round(target.getBoundingClientRect().height);
    if (height < smallest) problems.push(`"${(control.textContent || control.getAttribute("name") || "").trim().slice(0, 40)}" is ${height} px high`);
  }
  const bar = document.querySelector("[data-action-bar]")?.getBoundingClientRect();
  const navigation = [...document.querySelectorAll("nav[aria-label=Main]")].at(-1)?.getBoundingClientRect();
  if (location.pathname.startsWith("/field/tasks/") && !bar) problems.push("has no main action");
  if (bar && navigation && (bar.top < 0 || bar.bottom > navigation.top + 1)) problems.push("the navigation covers the main action");
  // At the end of the page, nothing may stay hidden behind the fixed parts.
  window.scrollTo(0, document.documentElement.scrollHeight);
  const last = document.querySelector("main > :last-child")?.lastElementChild ?? document.querySelector("main > :last-child");
  const edge = (bar ?? navigation)?.top ?? window.innerHeight;
  if (last && last.getBoundingClientRect().bottom > edge + 1) problems.push("the end of the page stays behind the fixed bar");
  return problems;
}

async function main() {
  const executablePath = process.env.SMOKE_BROWSER;
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
  let failed = 0;
  try {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
      // tsx names functions with a helper that does not exist in the page.
      await context.addInitScript("globalThis.__name = (value) => value");
      const page = await context.newPage();
      await page.goto(`${APP}/login`);
      await page.locator("input[type=email]").fill("field@demo.suryaflow.test");
      await page.locator("input[type=password]").fill(process.env.SEED_PASSWORD ?? "");
      await page.locator("button[type=submit]").click();
      await page.waitForURL(`${APP}/field`);
      const links = page.locator('main a[href^="/field/tasks/"]');
      await links.first().waitFor();
      const tasks = new Set(await links.evaluateAll((all) => all.map((link) => link.getAttribute("href")!)));
      for (const path of ["/field", ...tasks, "/field/history", "/field/updates?show=all", "/field/account"]) {
        await page.goto(APP + path, { waitUntil: "networkidle" });
        // Forms that open in place are measured too.
        await page.evaluate(() => document.querySelectorAll("main details").forEach((item) => item.setAttribute("open", "")));
        const problems = await page.evaluate(measure, SMALLEST);
        failed += problems.length;
        console.log(`${problems.length ? "FAILED" : "passed"}  ${width} px  ${path.replace(/[0-9a-f-]{36}/, "…")}`);
        for (const problem of new Set(problems)) console.log(`        ${problem}`);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  if (failed > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
