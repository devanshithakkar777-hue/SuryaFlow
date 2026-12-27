/**
 * Walks one synthetic case through the running app in a real browser, as all four demo roles.
 * Start the local database, run `npm run seed:demo`, start the app, then:
 *
 *   npm run test:smoke
 *
 * It adds a customer and an application, so it refuses to run against anything but localhost. Values
 * are typed by hand, so it needs no AI key and says nothing about AI accuracy.
 */
import { randomInt } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { deflateSync } from "node:zlib";

const APP = process.env.SMOKE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.SEED_PASSWORD ?? "";
for (const url of [APP, process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""]) {
  if (!URL.canParse(url) || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("The smoke test only runs against a local app and a local Supabase.");
  }
}

const unique = String(randomInt(10_000_000, 99_999_999));
const CUSTOMER = `Smoke Test ${unique.replace(/\d/g, (digit) => "abcdefghij"[Number(digit)])}`;
const CONSUMER_NUMBER = `900${unique}`;
const TASK = `Photograph the roof ${unique}`;
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const DOCUMENTS = [
  {
    type: "electricity_bill",
    values: [
      ["Consumer name", CUSTOMER],
      ["Consumer number", CONSUMER_NUMBER],
      ["Service address", "7 Sample Society, Anand 388001"],
      ["Electricity company", "Madhya Gujarat Vij Company Limited"],
      ["Sanctioned load (kW)", "3"],
      ["Bill date", today],
    ],
  },
  {
    type: "identity_proof",
    values: [
      ["Name on ID", CUSTOMER],
      ["Type of ID", "Voter ID"],
      ["ID number, last 4 digits", "4321"],
      ["Address", "7 Sample Society, Anand 388001"],
    ],
  },
  {
    type: "bank_proof",
    values: [
      ["Account holder", CUSTOMER],
      ["Account number, last 4 digits", "8765"],
      ["IFSC", "EXMP0000417"],
      ["Bank", "Example Bank"],
    ],
  },
] as const;

const pdf = (name: string) => ({
  name: `${name}.pdf`,
  mimeType: "application/pdf",
  buffer: Buffer.from(`%PDF-1.4\n% synthetic ${name} ${unique}\n%%EOF\n`),
});

/** A real one-pixel image, because the server judges files by their content. */
function png() {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    let crc = 0xffffffff;
    for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
    return out;
  };
  const header = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0]);
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, Number(unique) % 256]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

let browser: Browser;
let page: Page;

function expect(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Expected ${what}`);
}

async function signIn(role: string, home: string, viewport = { width: 1366, height: 900 }) {
  const context = await browser.newContext({ viewport });
  page = await context.newPage();
  page.setDefaultTimeout(15_000);
  await page.goto(`${APP}/login`);
  await page.getByLabel("Email").fill(`${role}@demo.suryaflow.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${APP}${home}`);
}

const open = (label: string) => page.locator("summary", { hasText: label }).first().click();
const section = (name: string) => page.getByRole("region", { name, exact: true });

async function upload(applicationId: string, type: string, note: string) {
  await page.goto(`${APP}/applications/${applicationId}/documents`);
  const form = section("Add or replace a document");
  await form.getByLabel("Document").selectOption(type);
  await form.getByLabel("File").setInputFiles(pdf(type));
  await form.getByRole("button", { name: "Upload" }).click();
  await form.getByText(note).waitFor();
}

let applicationId = "";
let taskPath = "";

const STEPS: [name: string, run: () => Promise<void>][] = [
  ["A signed-out visitor only sees the sign-in page", async () => {
    page = await (await browser.newContext()).newPage();
    for (const path of ["/overview", "/customers", "/settings/team", "/field"]) {
      await page.goto(APP + path);
      expect(page.url() === `${APP}/login`, `${path} to lead to the sign-in page`);
    }
    await page.getByLabel("Email").fill("owner@demo.suryaflow.test");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText("Email or password is incorrect.").waitFor();
  }],
  ["Office admin adds a customer and an application", async () => {
    await signIn("admin", "/overview");
    await page.goto(`${APP}/customers/new`);
    await page.getByLabel("Full name").fill(CUSTOMER);
    await page.getByLabel("Mobile number").fill(`98${unique}`);
    await page.locator("main").getByRole("button").click();
    await page.getByRole("link", { name: "New application" }).first().click();
    await page.getByLabel("DISCOM").selectOption("MGVCL");
    await page.getByLabel("Consumer number").fill(CONSUMER_NUMBER);
    await page.getByLabel("Address", { exact: true }).fill("7 Sample Society");
    await page.getByLabel("Town or city").fill("Anand");
    await page.getByLabel("PIN code").fill("388001");
    await page.getByLabel("System size (kWp)").fill("3");
    await page.getByLabel("Looked after by").selectOption({ label: "Demo Coordinator" });
    await page.locator("main form").getByRole("button").click();
    await page.waitForURL(/\/applications\/[0-9a-f-]{36}$/);
    applicationId = page.url().split("/").at(-1)!;
  }],
  ["A stage is refused while its documents are not verified", async () => {
    await open("Record the next stage");
    await page.locator("#advance-source").selectOption("internal");
    await page.getByRole("button", { name: "Record stage" }).click();
    await page.getByText("These documents must be verified first").waitFor();
  }],
  ["Office admin uploads, types and verifies three documents", async () => {
    for (const { type, values } of DOCUMENTS) {
      await upload(applicationId, type, "Uploaded");
      await page.locator("nav[aria-label=Documents] a", { hasText: "To review" }).first().click();
      await page.getByRole("button", { name: "Type the values by hand" }).click();
      const list = section("Values on the document");
      for (const [label, value] of values) {
        const row = list.getByRole("listitem").filter({ has: page.getByText(label, { exact: true }) });
        await row.getByRole("textbox").fill(value);
        await row.getByRole("button", { name: "Save correction" }).click();
        await row.getByText("Corrected", { exact: true }).waitFor();
      }
      await page.getByRole("button", { name: "Mark as verified" }).click();
      await page.getByText(/^Verified by Demo Office Admin on/).waitFor();
    }
  }],
  ["Office admin records the internal stage but is not offered the official one", async () => {
    await page.goto(`${APP}/applications/${applicationId}`);
    await open("Record the next stage");
    await page.locator("#advance-source").selectOption("internal");
    await page.getByRole("button", { name: "Record stage" }).click();
    await page.getByText("The next stage is official.").waitFor();
    const team = await page.goto(`${APP}/settings/team`);
    expect(team && page.url() === `${APP}/overview`, "the team page to be closed to an office admin");
  }],
  ["Coordinator needs evidence for an official stage, then records it", async () => {
    await signIn("coordinator", "/overview");
    await page.goto(`${APP}/applications/${applicationId}`);
    await open("Record the next stage");
    await page.locator("#advance-source").selectOption("portal_screenshot");
    await page.getByRole("button", { name: "Record stage" }).click();
    await page.getByText("An official stage needs evidence.").waitFor();
    await upload(applicationId, "stage_evidence", "Uploaded.");
    await page.goto(`${APP}/applications/${applicationId}`);
    await open("Record the next stage");
    await page.locator("#advance-source").selectOption("portal_screenshot");
    const evidence = page.locator("#advance-evidenceDocumentId");
    const option = await evidence.locator("option", { hasText: "stage_evidence.pdf" }).getAttribute("value");
    await evidence.selectOption(option);
    await page.getByRole("button", { name: "Record stage" }).click();
    await page.getByText("Applied on National Portal (current)").waitFor();
  }],
  ["Coordinator gives the technician a task", async () => {
    await open("Add a task");
    await page.getByLabel("What needs doing").last().fill(TASK);
    await page.getByLabel("Assigned to").last().selectOption({ label: "Demo Technician" });
    await page.getByLabel("Finish by").last().fill(today);
    await page.getByRole("button", { name: "Add task" }).click();
    await page.getByText("Task added.").waitFor();
  }],
  ["Technician does the task on a phone and cannot open office pages", async () => {
    await signIn("field", "/field", { width: 390, height: 800 });
    for (const path of ["/overview", `/applications/${applicationId}`, "/customers"]) {
      await page.goto(APP + path);
      expect(page.url() === `${APP}/field`, `${path} to be closed to a technician`);
    }
    const blocked = await page.request.get(`${APP}/api/benchmark/results`);
    expect(blocked.status() === 403, "the results download to be closed to a technician");
    const task = page.getByRole("link", { name: TASK });
    taskPath = (await task.getAttribute("href"))!.replace("/field/", "/");
    await task.click();
    await page.getByText(CUSTOMER).waitFor();
    await page.getByRole("button", { name: "Start work" }).click();
    await page.getByRole("button", { name: "Finish and send to office" }).waitFor();
    await page.locator("select[name=documentType]").selectOption("site_photo_before");
    await page.locator("input[type=file]").setInputFiles({ name: "roof.png", mimeType: "image/png", buffer: png() });
    await page.getByRole("button", { name: "Upload" }).click();
    await page.getByText("Uploaded.", { exact: true }).waitFor();
    await page.getByLabel("What you did and saw").fill(`Roof is clear ${unique}`);
    await page.getByRole("button", { name: "Finish and send to office" }).click();
    await page.getByText("Finished and sent to the office").waitFor();
    await page.getByText(`Roof is clear ${unique}`).first().waitFor();
  }],
  ["Coordinator checks the finished work and accepts it", async () => {
    await signIn("coordinator", "/overview");
    await page.goto(APP + taskPath);
    await page.getByText(`Roof is clear ${unique}`).first().waitFor();
    await page.getByRole("button", { name: "Accept" }).click();
    await page.getByRole("button", { name: "Accept" }).waitFor({ state: "detached" });
  }],
  ["Owner sees who did what, and saves a customer message made from recorded facts", async () => {
    await signIn("owner", "/overview");
    await page.goto(`${APP}/applications/${applicationId}`);
    const history = section("History");
    for (const text of ["Demo Office Admin", "Demo Coordinator", "Demo Technician"]) {
      await history.getByText(text).first().waitFor();
    }
    await section("Messages to the customer").getByRole("link", { name: "Write a message" }).click();
    const message = await page.getByRole("textbox", { name: "Message" }).inputValue();
    expect(message.includes(CUSTOMER.split(" ")[0]), "the update to address the customer");
    expect(!/guarantee|will be approved|will receive/i.test(message), "no promise in the update");
    await page.getByRole("button", { name: "Save as reviewed" }).click();
    await page.getByText("Confirm that you have checked the message").waitFor();
    await page.getByLabel("I have read this message and it matches the record.").check();
    await page.getByRole("button", { name: "Save as reviewed" }).click();
    await page.getByRole("button", { name: "Copy message" }).waitFor();
    await page.goto(`${APP}/settings/team`);
    await page.getByText("Demo Technician").first().waitFor();
  }],
  ["Signing out ends the session", async () => {
    await page.getByRole("button", { name: /^Account: / }).first().click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.waitForURL(`${APP}/login`);
    await page.goto(`${APP}/overview`);
    expect(page.url() === `${APP}/login`, "the overview to be closed after signing out");
  }],
];

async function main() {
  // Uses Chrome from this computer. Set SMOKE_BROWSER to the path of another Chromium browser.
  const executablePath = process.env.SMOKE_BROWSER;
  browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
  try {
    for (const [name, run] of STEPS) {
      try {
        await run();
      } catch (error) {
        console.error(`FAILED  ${name}\n        at ${page?.url()}`);
        throw error;
      }
      console.log(`passed  ${name}`);
    }
    console.log(`${STEPS.length} of ${STEPS.length} steps passed. Added the synthetic customer "${CUSTOMER}".`);
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
