/**
 * Goes through the practice app on the internet in a real browser, as all four demo roles: the
 * office, field, AI document and management journeys, permissions and direct links.
 *
 * Run it in the suryaflow-rehearsal folder. It needs Chrome or Edge, and nothing new to install:
 *
 *   npx tsx --env-file=.env.local scripts/hosted-check.ts
 *
 * It refuses any other app, and the project that holds the timed results. It adds one customer called
 * "Hosted Check ...", and withdraws that application at the end. A result list and pictures go into
 * hosted-check-results. The password is never written anywhere.
 *
 * To try it on this computer: add --local, with SMOKE_URL for an app that is not on port 3000.
 */
import { randomInt } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { checkTarget, PRACTICE_APP } from "./check-target";

const LOCAL = process.argv.includes("--local");
const APP = LOCAL ? (process.env.SMOKE_URL ?? "http://localhost:3000") : PRACTICE_APP;
const SESSION = checkTarget({ app: APP, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", local: LOCAL });
const PASSWORD = process.env.SEED_PASSWORD ?? "";
if (!PASSWORD) throw new Error("SEED_PASSWORD is missing from .env.local. It is the password of the demo accounts.");
const hide = (text: string) => text.replaceAll(PASSWORD, "[hidden]");

const HOMES = { owner: "/overview", admin: "/overview", coordinator: "/overview", field: "/field" } as const;
type Role = keyof typeof HOMES;

const unique = String(randomInt(100_000, 999_999));
const CUSTOMER = `Hosted Check ${unique.replace(/\d/g, (digit) => "abcdefghij"[Number(digit)])}`;
/** What the bill shows. The application starts with the last two digits swapped. */
const ON_BILL = `90210${unique}42`;
const TYPED_WRONG = `90210${unique}24`;
const TASK = `Photograph the roof ${unique}`;
const BLOCKED_NOTE = `House locked ${unique}`;
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const BILL = [
  ["Consumer name", CUSTOMER],
  ["Consumer number", ON_BILL],
  ["Service address", "7 Sample Society, Anand 388001"],
  ["Electricity company", "Madhya Gujarat Vij Company Limited"],
  ["Sanctioned load (kW)", "3"],
  ["Bill date", today],
] as const;
const TYPED_DOCUMENTS = [
  ["identity_proof", "Identity", [
    ["Name on ID", CUSTOMER],
    ["Type of ID", "Voter ID"],
    ["ID number, last 4 digits", "4321"],
    ["Address", "7 Sample Society, Anand 388001"],
  ]],
  ["bank_proof", "Bank", [
    ["Account holder", CUSTOMER],
    ["Account number, last 4 digits", "8765"],
    ["IFSC", "EXMP0000417"],
    ["Bank", "Example Bank"],
  ]],
] as const;

/** A one-page PDF with real text, so that the AI has something to read. */
function pdf(title: string, rows: readonly (readonly [string, string])[]) {
  const lines = ["SYNTHETIC TEST DOCUMENT", title, ...rows.map(([label, value]) => `${label}: ${value}`)];
  const text = `BT /F1 13 Tf 60 780 Td 24 TL ${lines.map((line) => `(${line.replace(/[()\\]/g, "")}) Tj T*`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const at = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(at).padStart(10, "0")} 00000 n \n`;
  });
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF\n`;
  return { name: `${title.toLowerCase().replaceAll(" ", "-")}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(body, "latin1") };
}

/** Stops the whole run. Anything else only fails its own step. */
class WrongTarget extends Error {}

let browser: Browser;
let page: Page;
const pages = new Map<Role, Page>();
/** Errors the browser reported on our pages, with the page they came from. */
const browserErrors: string[] = [];
let expectErrors = false;

function expect(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Expected ${what}`);
}

async function newPage(role?: Role) {
  const context: BrowserContext = await browser.newContext({
    viewport: role === "field" ? { width: 390, height: 844 } : { width: 1366, height: 900 },
  });
  const created = await context.newPage();
  created.setDefaultTimeout(30_000);
  created.setDefaultNavigationTimeout(60_000);
  const note = (text: string) => {
    if (!expectErrors) browserErrors.push(`${role ?? "signed out"} ${new URL(created.url()).pathname}: ${hide(text).slice(0, 300)}`);
  };
  created.on("pageerror", (error) => note(error.message));
  created.on("console", (message) => {
    // The step that reads the bill reports a failed reading itself.
    if (message.type() === "error" && !message.location().url.endsWith("/extract")) note(message.text());
  });
  return created;
}

async function signIn(role: Role) {
  page = await newPage(role);
  await page.goto(`${APP}/login`);
  await page.getByLabel("Email").fill(`${role}@demo.suryaflow.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(APP + HOMES[role]);
  const session = (await page.context().cookies()).filter(({ name }) => name.includes("-auth-token"));
  // The app names this cookie after its project, so this shows which project the app really uses.
  if (session.length === 0 || !session.every(({ name }) => name.startsWith(SESSION))) {
    throw new WrongTarget("The app uses another Supabase project than this folder. Stopped before adding anything.");
  }
  pages.set(role, page);
  return session;
}

/** Continues as someone who signed in earlier. */
function as(role: Role) {
  const found = pages.get(role);
  expect(found, `${role} to be signed in`);
  page = found;
}

const go = (to: string) => page.goto(APP + to);
const at = () => new URL(page.url()).pathname;
const open = (label: string) => page.locator("summary", { hasText: label }).first().click();
const section = (name: string) => page.getByRole("region", { name, exact: true });
const documentsPage = () => `/applications/${applicationId}/documents`;

async function upload(type: string, file: ReturnType<typeof pdf>) {
  await go(documentsPage());
  const form = section("Add or replace a document");
  await form.getByLabel("Document").selectOption(type);
  await form.getByLabel("File").setInputFiles(file);
  await form.getByRole("button", { name: "Upload" }).click();
  // The app reads a bill, an identity proof and a bank proof by itself, which can take a minute.
  await form.getByText(/^Uploaded/).waitFor({ timeout: 120_000 });
}

const openDocument = (label: string) => page.locator("nav[aria-label=Documents] a", { hasText: label }).first().click();
const row = (label: string) =>
  section("Values on the document").getByRole("listitem").filter({ has: page.getByText(label, { exact: true }) });

/** Gives every value of the open document a decision. Without a usable reading by AI, the office types them. */
async function decideValues(values: readonly (readonly [string, string])[]) {
  const byHand = page.getByRole("button", { name: "Type the values by hand" });
  await byHand.or(row(values[0][0])).first().waitFor();
  if (await byHand.isVisible()) await byHand.click();
  const all = page.getByRole("button", { name: /^Accept \d+ values without warnings$/ });
  if (await all.isVisible()) {
    await all.click();
    await all.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Saving…" }).waitFor({ state: "detached" });
  }
  await row(values[0][0]).waitFor();
  for (const [label, value] of values) {
    const box = row(label).getByRole("textbox");
    if (!(await box.isVisible())) continue;
    await box.fill(value);
    await row(label).getByRole("button", { name: /^(Save correction|Accept)$/ }).click();
    await row(label).getByText(/^(Corrected|Accepted)$/).waitFor();
  }
}

async function verify() {
  await page.getByRole("button", { name: "Mark as verified" }).click();
  await page.getByText(/^Verified by Demo Office Admin on/).waitFor();
}

/** Opens a page this person may not see, and waits until the app has sent them to their own start page. */
async function closed(to: string, home: string) {
  await go(to);
  // Some pages answer first and send the visitor on a moment later.
  await page.waitForURL(APP + home, { timeout: 10_000 }).catch(() => {
    throw new Error(`Expected ${to} to be closed, not open at ${at()}`);
  });
}

/** The page has its heading, no error screen, nothing wider than the window, and labels that point to one thing. */
async function sound(to: string) {
  const response = await go(to);
  expect(response?.ok(), `${to} to open, not ${response?.status()}`);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  expect(at() === new URL(APP + to).pathname, `${to} to stay open, not ${at()}`);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra <= 0, `${to} to fit the window. It is ${extra} px too wide`);
  const twice = await page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  });
  expect(twice.length === 0, `${to} to use each id once, not twice: ${twice.join(", ")}`);
}

async function eachWorks(paths: readonly string[]) {
  const faults: string[] = [];
  for (const to of paths) await sound(to).catch((error: Error) => faults.push(error.message.split("\n")[0]));
  if (faults.length > 0) throw new Error(faults.join("; "));
}

let applicationId = "";
let customerId = "";
let taskId = "";
let messagePath = "";
let readByAi = false;

type Step = {
  journey: "Access" | "Office" | "AI documents" | "Field" | "Management" | "Permissions" | "Tidy up";
  name: string;
  /** Earlier steps this one cannot do without. */
  needs?: string[];
  run: () => Promise<string | void>;
};

const OFFICE_PAGES = [
  "/overview", "/action-centre", "/applications", "/applications/new", "/customers", "/customers/new", "/documents",
  "/tasks", "/communications", "/communications/new", "/communications/contacts", "/communications/contacts/new",
  "/monitoring", "/monitoring/history", "/copilot", "/evaluation", "/evaluation/history", "/settings/scheme",
  "/settings/checklists", "/settings/monitoring", "/settings/ai", "/settings/company", "/settings/account",
];
const OWNER_PAGES = ["/analytics", "/settings/team", "/settings/contact"];
const FIELD_PAGES = ["/field", "/field/history", "/field/updates", "/field/account"];

const STEPS: Step[] = [
  {
    journey: "Access",
    name: "The app answers, and a signed-out visitor only sees the sign-in page",
    async run() {
      page = await newPage();
      const started = Date.now();
      // The free server sleeps when idle and can need a minute or more to start.
      for (;;) {
        await go("/login").catch(() => null);
        if (await page.getByLabel("Email").waitFor({ timeout: 10_000 }).then(() => true, () => false)) break;
        expect(Date.now() - started < 240_000, "the app to answer within 4 minutes");
      }
      const seconds = Math.round((Date.now() - started) / 1000);
      for (const to of ["/", "/overview", "/customers", "/settings/team", "/field"]) {
        await go(to);
        expect(at() === "/login", `${to} to lead to the sign-in page`);
      }
      return `First answer after ${seconds} s.`;
    },
  },
  {
    journey: "Access",
    name: "All four roles sign in, and page scripts cannot read the session",
    async run() {
      for (const role of Object.keys(HOMES) as Role[]) {
        for (const cookie of await signIn(role)) {
          expect(cookie.httpOnly && cookie.sameSite === "Lax" && (LOCAL || cookie.secure), "a protected session cookie");
        }
        const visible = await page.evaluate(() => document.cookie);
        expect(!visible.includes("-auth-token"), "the session to be hidden from page scripts");
      }
    },
  },
  {
    journey: "Access",
    name: "A wrong password is refused",
    async run() {
      page = await newPage();
      await go("/login");
      await page.getByLabel("Email").fill("owner@demo.suryaflow.test");
      await page.getByLabel("Password").fill("not-the-password");
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.getByText("Email or password is incorrect.").waitFor();
    },
  },
  {
    journey: "Access",
    name: "Pages carry the security settings, and a script that was added to a page does not run",
    async run() {
      as("owner");
      const headers = (await go("/overview"))!.headers();
      const policy = headers["content-security-policy"] ?? "";
      expect(/script-src [^;]*'nonce-/.test(policy), "a script policy with a nonce");
      expect(headers["x-content-type-options"] === "nosniff" && headers["x-frame-options"] === "DENY", "the other headers");
      expectErrors = true;
      const ran = await page.evaluate(async () => {
        const holder = document.createElement("div");
        holder.innerHTML = `<img src="data:," onerror="window.injected = true">`;
        document.body.append(holder);
        await new Promise((resolve) => setTimeout(resolve, 500));
        holder.remove();
        return "injected" in window;
      });
      expectErrors = false;
      expect(!ran, "the added script not to run");
    },
  },
  {
    journey: "Office",
    name: "Office admin adds a customer and an application",
    async run() {
      as("admin");
      await go("/customers/new");
      await page.getByLabel("Full name").fill(CUSTOMER);
      await page.getByLabel("Mobile number").fill(`9800${unique}`);
      await page.locator("main form").getByRole("button").click();
      await page.waitForURL(/\/customers\/[0-9a-f-]{36}$/);
      customerId = at().split("/").at(-1)!;
      await page.getByRole("link", { name: "New application" }).first().click();
      await page.getByLabel("DISCOM").selectOption("MGVCL");
      await page.getByLabel("Consumer number").fill(TYPED_WRONG);
      await page.getByLabel("Address", { exact: true }).fill("7 Sample Society");
      await page.getByLabel("Town or city").fill("Anand");
      await page.getByLabel("PIN code").fill("388001");
      await page.getByLabel("System size (kWp)").fill("3");
      await page.getByLabel("Looked after by").selectOption({ label: "Demo Coordinator" });
      await page.locator("main form").getByRole("button").click();
      await page.waitForURL(/\/applications\/[0-9a-f-]{36}$/);
      applicationId = at().split("/").at(-1)!;
    },
  },
  {
    journey: "Office",
    name: "A stage is refused while its documents are not verified",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("admin");
      await go(`/applications/${applicationId}`);
      await open("Record the next stage");
      await page.locator("#advance-source").selectOption("internal");
      await page.getByRole("button", { name: "Record stage" }).click();
      await page.getByText("These documents must be verified first").waitFor();
    },
  },
  {
    journey: "AI documents",
    name: "A synthetic bill is uploaded, stored and shown again",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("admin");
      await upload("electricity_bill", pdf("Electricity bill", BILL));
      await openDocument("Electricity bill");
      const link = await page.getByRole("link", { name: "Open original in a new tab" }).getAttribute("href");
      const file = await page.request.get(link!);
      expect(file.ok() && (await file.body()).subarray(0, 5).toString() === "%PDF-", "the stored file to open");
      const bare = await (await newPage()).request.get(link!.split("?")[0]);
      expect(!bare.ok(), "the file to stay closed without its signed link");
    },
  },
  {
    journey: "AI documents",
    name: "Gemini reads the bill",
    needs: ["A synthetic bill is uploaded, stored and shown again"],
    async run() {
      as("admin");
      await go(documentsPage());
      await openDocument("Electricity bill");
      const badge = section("Values on the document").getByText("Read by AI").first();
      const again = page.getByRole("button", { name: "Read with AI" });
      await badge.or(again).first().waitFor();
      let first = "";
      if (!(await badge.isVisible())) {
        const reason = section("Values on the document").getByRole("alert").first();
        first = await reason.innerText();
        await again.click();
        await page.getByRole("button", { name: "Reading, up to a minute" }).waitFor({ state: "detached", timeout: 120_000 });
        await badge.waitFor({ timeout: 5_000 }).catch(async () => {
          throw new Error(`Two readings failed. The app says: ${await reason.innerText()}`);
        });
      }
      readByAi = true;
      const wrong: string[] = [];
      for (const [label, value] of BILL) {
        const read = await row(label).getByRole("textbox").inputValue();
        const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (plain(read) !== plain(value) && !(label.includes("load") && parseFloat(read) === 3)) wrong.push(`${label}: "${read}"`);
      }
      const quality = wrong.length === 0 ? "All 6 values as printed." : `To look at, not as printed: ${wrong.join(", ")}.`;
      return first ? `${quality} The first reading failed: ${first}` : quality;
    },
  },
  {
    journey: "AI documents",
    name: "A fixed rule finds the wrong consumer number, and the bill cannot be verified",
    needs: ["A synthetic bill is uploaded, stored and shown again"],
    async run() {
      as("admin");
      await go(documentsPage());
      await openDocument("Electricity bill");
      if (!readByAi) await decideValues(BILL);
      const compared = section("Compared with the application").getByRole("row").filter({ hasText: "Consumer number" });
      await compared.getByText("Mismatch").filter({ visible: true }).first().waitFor();
      await section("Problems found").getByText("Serious").first().waitFor();
      expect(await page.getByRole("button", { name: "Mark as verified" }).isDisabled(), "the bill to wait for a decision");
      if (!readByAi) return "With values typed by hand, because the AI reading did not work.";
    },
  },
  {
    journey: "AI documents",
    name: "A person corrects the application, the problem goes away, and the bill is verified",
    needs: ["A fixed rule finds the wrong consumer number, and the bill cannot be verified"],
    async run() {
      as("admin");
      await go(`/applications/${applicationId}/edit`);
      await page.getByLabel("Consumer number").fill(ON_BILL);
      await page.locator("main form").getByRole("button").click();
      await page.waitForURL(`${APP}/applications/${applicationId}`);
      await go(documentsPage());
      await openDocument("Electricity bill");
      await section("Problems found").getByText("Serious").waitFor({ state: "detached" });
      await decideValues(BILL);
      await verify();
    },
  },
  {
    journey: "AI documents",
    name: "The measured evaluation opens and says what it does not show",
    async run() {
      as("admin");
      await sound("/evaluation");
      await section("What is measured and how").waitFor();
      await section("What these numbers do not show").waitFor();
    },
  },
  {
    journey: "Office",
    name: "Office admin verifies the identity and bank documents, then records the stage",
    needs: ["A person corrects the application, the problem goes away, and the bill is verified"],
    async run() {
      as("admin");
      for (const [type, label, values] of TYPED_DOCUMENTS) {
        await upload(type, pdf(`${label} proof`, values));
        await openDocument(label);
        await decideValues(values);
        await verify();
      }
      await go(`/applications/${applicationId}`);
      await open("Record the next stage");
      await page.locator("#advance-source").selectOption("internal");
      await page.getByRole("button", { name: "Record stage" }).click();
      await page.getByText("The next stage is official.").waitFor();
    },
  },
  {
    journey: "Office",
    name: "Coordinator gives the technician a visit",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("coordinator");
      await go(`/applications/${applicationId}`);
      await open("Add a task");
      await page.getByLabel("What needs doing").last().fill(TASK);
      await page.getByLabel("Assigned to").last().selectOption({ label: "Demo Technician" });
      await page.getByLabel("Finish by").last().fill(today);
      await page.getByLabel("Visit day").last().fill(today);
      await page.getByRole("button", { name: "Add task" }).click();
      await page.getByText("Task added.").waitFor();
    },
  },
  {
    journey: "Field",
    name: "Technician opens the visit on a phone and sees the site",
    needs: ["Coordinator gives the technician a visit"],
    async run() {
      as("field");
      await sound("/field");
      const task = page.getByRole("link", { name: TASK }).first();
      taskId = (await task.getAttribute("href"))!.split("/").at(-1)!;
      await task.click();
      const site = section("Site");
      await site.getByText(CUSTOMER).waitFor();
      await site.getByText("7 Sample Society").waitFor();
    },
  },
  {
    journey: "Field",
    name: "Technician reports the visit as blocked, and the office is told without reloading",
    needs: ["Technician opens the visit on a phone and sees the site"],
    async run() {
      as("coordinator");
      await go("/overview");
      // The page first learns which tasks were already blocked.
      await page.waitForResponse((response) => response.url().includes("/api/tasks/blocked"), { timeout: 20_000 }).catch(() => null);
      await page.waitForTimeout(1500);
      as("field");
      await go(`/field/tasks/${taskId}`);
      await open("I cannot do this now");
      await page.getByLabel("Tell the office what happened").fill(BLOCKED_NOTE);
      await page.getByRole("button", { name: "Report to office" }).click();
      await page.getByText("The office can see this.").waitFor();
      const reported = Date.now();
      as("coordinator");
      await page.bringToFront();
      await page.getByText(`Task blocked: ${TASK}`).waitFor({ timeout: 45_000 });
      return `Notice after ${Math.round((Date.now() - reported) / 1000)} s.`;
    },
  },
  {
    journey: "Field",
    name: "Technician continues, adds a photo and finishes",
    needs: ["Technician opens the visit on a phone and sees the site"],
    async run() {
      as("field");
      await go(`/field/tasks/${taskId}`);
      await page.getByRole("button", { name: "Resume work" }).click();
      await page.getByRole("button", { name: "Finish and send to office" }).waitFor();
      await page.locator("select[name=documentType]").selectOption("site_photo_before");
      const picture = await page.screenshot({ type: "png" });
      await page.locator("input[type=file]").setInputFiles({ name: "roof.png", mimeType: "image/png", buffer: picture });
      await page.getByRole("button", { name: "Upload" }).click();
      await page.getByText("Uploaded.", { exact: true }).waitFor();
      await page.getByLabel("What you did and saw").fill(`Roof is clear ${unique}`);
      await page.getByRole("button", { name: "Finish and send to office" }).click();
      await page.getByText("Finished and sent to the office").waitFor();
    },
  },
  {
    journey: "Field",
    name: "Coordinator sees the note and photo, and accepts the work",
    needs: ["Technician continues, adds a photo and finishes"],
    async run() {
      as("coordinator");
      await go(`/tasks/${taskId}`);
      await page.getByText(`Roof is clear ${unique}`).first().waitFor();
      await page.getByText("roof.png").first().waitFor();
      await page.getByRole("button", { name: "Accept work" }).click();
      await page.getByRole("button", { name: "Accept work" }).waitFor({ state: "detached" });
    },
  },
  {
    journey: "Office",
    name: "Coordinator reviews a customer message made from recorded facts",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("coordinator");
      await go(`/applications/${applicationId}`);
      await section("Messages to the customer").getByRole("link", { name: "Write a message" }).click();
      const message = await page.getByRole("textbox", { name: "Message" }).inputValue();
      expect(message.includes("Hosted"), "the message to address the customer");
      expect(!/guarantee|will be approved|will receive/i.test(message), "no promise in the message");
      await page.getByLabel("I have read this message and it matches the record.").check();
      await page.getByRole("button", { name: "Save as reviewed" }).click();
      await page.getByRole("button", { name: "Copy message" }).waitFor();
      messagePath = at();
    },
  },
  {
    journey: "Management",
    name: "Owner opens every page",
    async run() {
      as("owner");
      await eachWorks([...OFFICE_PAGES, ...OWNER_PAGES]);
      return `${OFFICE_PAGES.length + OWNER_PAGES.length} pages.`;
    },
  },
  {
    journey: "Management",
    name: "Owner sees what needs action, where cases wait and who did what",
    async run() {
      as("owner");
      await go("/overview");
      await section("Action required").waitFor();
      await section("Applications by stage").waitFor();
      await go("/analytics");
      await section("Where applications wait").waitFor();
      await page.getByRole("heading", { name: /^Who holds the work/ }).waitFor();
      await go("/monitoring");
      await page.getByRole("heading", { level: 1, name: "Monitoring" }).waitFor();
    },
  },
  {
    journey: "Management",
    name: "The history of the case names everyone who worked on it",
    needs: ["Coordinator sees the note and photo, and accepts the work"],
    async run() {
      as("owner");
      await go(`/applications/${applicationId}`);
      for (const name of ["Demo Office Admin", "Demo Coordinator", "Demo Technician"]) {
        await section("History").getByText(name).first().waitFor();
      }
    },
  },
  {
    journey: "Management",
    name: "Ask SuryaFlow answers from the records",
    async run() {
      as("owner");
      await go("/copilot");
      await page.getByLabel("Your question").fill("Which applications need attention today?");
      const answered = page.waitForResponse((response) => response.url().endsWith("/api/copilot"), { timeout: 60_000 });
      await page.getByRole("button", { name: "Ask", exact: true }).click();
      expect((await answered).ok(), "an answer");
      await page.locator("main [aria-live=polite][aria-busy=false]").waitFor();
      expect((await page.locator("main [aria-live=polite] a").count()) > 0, "links to the records behind the answer");
    },
  },
  {
    journey: "Permissions",
    name: "Technician cannot open any office page or download, also not by direct link",
    async run() {
      as("field");
      const office = [...OFFICE_PAGES, ...OWNER_PAGES].filter((to) => to !== "/settings/account");
      if (applicationId) office.push(`/applications/${applicationId}`, documentsPage(), `/customers/${customerId}`);
      if (messagePath) office.push(messagePath);
      for (const to of office) await closed(to, "/field");
      for (const to of ["/api/benchmark/results", "/api/tasks/blocked"]) {
        expect((await page.request.get(APP + to)).status() === 403, `${to} to be closed to a technician`);
      }
      return `${office.length} pages and 2 downloads.`;
    },
  },
  {
    journey: "Permissions",
    name: "Office admin and coordinator cannot open the owner's or the technician's pages",
    async run() {
      for (const role of ["admin", "coordinator"] as const) {
        as(role);
        for (const to of [...OWNER_PAGES, ...FIELD_PAGES]) await closed(to, "/overview");
      }
    },
  },
  {
    journey: "Permissions",
    name: "Office admin, coordinator and technician can open all of their own pages",
    async run() {
      as("admin");
      await eachWorks(OFFICE_PAGES);
      as("coordinator");
      await eachWorks(OFFICE_PAGES);
      as("field");
      await eachWorks(FIELD_PAGES);
    },
  },
  {
    journey: "Permissions",
    name: "Direct links open the right record, and a link to nothing says so",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("coordinator");
      const links = [`/applications/${applicationId}`, documentsPage(), `/customers/${customerId}`, ...(messagePath ? [messagePath] : [])];
      for (const to of links) {
        await sound(to);
        await page.getByText(CUSTOMER).first().waitFor();
      }
      expectErrors = true;
      for (const to of ["/applications/00000000-0000-4000-8000-000000000000", "/customers/not-a-record", "/no-such-page"]) {
        await go(to);
        await page.getByRole("heading", { name: "Page not found" }).first().waitFor();
      }
      expectErrors = false;
      page = await newPage();
      await go(links[0]);
      expect(at() === "/login", "a signed-out visitor with a direct link to land on the sign-in page");
    },
  },
  {
    journey: "Tidy up",
    name: "Coordinator withdraws the test application",
    needs: ["Office admin adds a customer and an application"],
    async run() {
      as("coordinator");
      await go(`/applications/${applicationId}`);
      await open("Change status");
      const form = section("Application status");
      await form.getByLabel("New status").selectOption({ label: "Withdrawn" });
      await form.getByLabel("Reason").fill("Automatic check finished");
      await form.getByRole("button", { name: "Change status" }).click();
      await page.getByText("Open to Withdrawn").first().waitFor();
    },
  },
  {
    journey: "Access",
    name: "Signing out ends the session",
    async run() {
      as("owner");
      await go("/overview");
      await page.getByRole("button", { name: /^Account: / }).first().click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await page.waitForURL(`${APP}/login`);
      await go("/overview");
      expect(at() === "/login", "the overview to be closed after signing out");
    },
  },
  {
    journey: "Access",
    name: "The browser reported no errors on any page",
    async run() {
      const different = [...new Set(browserErrors)];
      if (different.length > 0) throw new Error(`${different.length} different errors. ${different.slice(0, 8).join(" | ")}`);
    },
  },
];

type Result = { journey: string; step: string; result: "Passed" | "Failed" | "Not tested"; note: string; seconds: number; picture: string };

async function startBrowser() {
  const executablePath = process.env.SMOKE_BROWSER;
  if (executablePath) return chromium.launch({ executablePath });
  return chromium.launch({ channel: "chrome" }).catch(() =>
    chromium.launch({ channel: "msedge" }).catch(() => {
      throw new Error("Neither Chrome nor Edge could be started. Install one of them and try again.");
    }),
  );
}

async function save(folder: string, started: Date, results: Result[]) {
  const count = (result: Result["result"]) => results.filter((item) => item.result === result).length;
  const cell = (text: string) => text.replaceAll("|", "\\|").replace(/\s+/g, " ");
  const summary = `${count("Passed")} passed, ${count("Failed")} failed, ${count("Not tested")} not tested`;
  await writeFile(
    path.join(folder, "results.md"),
    [
      `# ${LOCAL ? "Local trial of the hosted check" : "Hosted check"}`,
      "",
      `${APP}, ${started.toISOString()}, ${browser.version()}. Synthetic customer: ${CUSTOMER}.`,
      "",
      `**${summary}.** A scripted browser did this. It does not replace a real phone, a screen reader or a person's judgement.`,
      "",
      "| Journey | Step | Result | Seconds | Note |",
      "| --- | --- | --- | --- | --- |",
      ...results.map((item) => `| ${item.journey} | ${item.step} | ${item.result} | ${item.seconds} | ${cell(item.note)} |`),
      "",
    ].join("\n"),
  );
  await writeFile(
    path.join(folder, "results.json"),
    JSON.stringify({ app: APP, started, browser: browser.version(), customer: CUSTOMER, results }, null, 2),
  );
  return summary;
}

async function main() {
  const started = new Date();
  const folder = path.resolve("hosted-check-results", started.toISOString().slice(0, 19).replace(/[:T]/g, "-"));
  browser = await startBrowser();
  await mkdir(folder, { recursive: true });
  const results: Result[] = [];
  console.log(`Checking ${APP}. This takes about 5 minutes.\n`);
  try {
    for (const [index, step] of STEPS.entries()) {
      const from = Date.now();
      const missing = step.needs?.find((name) => results.find((item) => item.step === name)?.result !== "Passed");
      let result: Result["result"] = "Passed";
      let note = "";
      let picture = "";
      let stop: unknown;
      if (missing) {
        result = "Not tested";
        note = `Needs "${missing}".`;
      } else {
        try {
          note = (await step.run()) ?? "";
        } catch (error) {
          result = "Failed";
          note = hide(error instanceof Error ? error.message : String(error)).slice(0, 1500);
          if (error instanceof WrongTarget) stop = error;
        }
        expectErrors = false;
        picture = `${String(index + 1).padStart(2, "0")}-${result.toLowerCase()}.png`;
        // The sign-in page is not photographed after a failure: a typed password must not end up in a file.
        const typed = await page.locator("input[type=password]").count().catch(() => 1);
        if (typed > 0 && result === "Failed") picture = "";
        else await page.screenshot({ path: path.join(folder, picture), fullPage: true }).catch(() => (picture = ""));
      }
      results.push({ journey: step.journey, step: step.name, result, note, seconds: Math.round((Date.now() - from) / 1000), picture });
      console.log(`${result.padEnd(10)}  ${step.journey}: ${step.name}${note ? `\n            ${note.split("\n")[0]}` : ""}`);
      if (stop) throw stop;
    }
  } finally {
    const summary = await save(folder, started, results);
    console.log(`\n${summary}.\nResult list and pictures: ${folder}`);
    await browser.close();
  }
  if (results.some((item) => item.result !== "Passed")) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(hide(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
});
