/**
 * Draws the synthetic documents and writes ground-truth.json from benchmark/cases.ts.
 * The output is committed, so this only needs to run after a case changes:
 *
 *   npx playwright-core install chromium   (once)
 *   npm run benchmark:generate
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { CASES, DATASET_VERSION, DEMO_CASES, REFERENCE_DATE, type CaseDefinition, type Printed, type Quality } from "./cases";

const directory = `benchmark/${DATASET_VERSION}`;
const NOTICE = "SYNTHETIC TEST DOCUMENT. NOT ISSUED BY ANY COMPANY, BANK OR AUTHORITY.";

const printDate = (iso: string) => iso.split("-").reverse().join("-");
const row = (label: string, value: string) => `<tr><th>${label}</th><td>${value}</td></tr>`;

function body(printed: Printed): string {
  if (printed.kind === "electricity_bill") {
    const units = (Number(printed.consumer_number.slice(-3)) % 260) + 90;
    return `<h1>${printed.utility_name}</h1><h2>Electricity bill</h2><table>
      ${row("Consumer No.", printed.consumer_number)}
      ${row("Name", printed.consumer_name)}
      ${row("Service address", printed.service_address)}
      ${printed.bill_date ? row("Bill date", printDate(printed.bill_date)) : ""}
      ${row("Tariff", "RGP")}
      ${row("Sanctioned load", `${printed.sanctioned_load_kw} kW`)}
      ${row("Meter No.", `MT${printed.consumer_number.slice(2, 9)}`)}
      ${row("Units consumed", String(units))}
      ${row("Amount payable", `Rs ${(units * 6.4).toFixed(2)}`)}</table>`;
  }
  if (printed.kind === "identity_proof") {
    return `<h1>${printed.id_kind}</h1><h2>For software testing</h2><table>
      ${row("Name", printed.holder_name)}
      ${row("Card No.", printed.id_number)}
      ${row("Address", printed.address)}</table>`;
  }
  return `<h1>${printed.bank_name}</h1><h2>Savings account passbook</h2><table>
      ${row("Account holder", printed.account_holder_name)}
      ${row("Account No.", printed.account_number)}
      ${row("IFSC", printed.ifsc)}
      ${row("Branch", printed.branch)}
      ${row("Account type", "Savings")}</table>`;
}

const LOOK: Record<Quality, string> = {
  clean: "",
  scan: `body{background:#d5d5d5}.sheet{transform:rotate(-0.8deg);filter:grayscale(1) contrast(.9) blur(.35px);background:#f3f3f3}`,
  photo: `body{background:#6d5a48}.sheet{transform:perspective(1500px) rotateX(9deg) rotateY(-7deg) rotate(2.4deg) scale(.9);
    filter:blur(.8px) contrast(.86) sepia(.14)}
    .sheet::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(0,0,0,.4),transparent 45%,rgba(255,255,255,.28) 75%,rgba(0,0,0,.2))}`,
};

function html(printed: Printed, quality: Quality): string {
  return `<!doctype html><meta charset="utf-8"><title>Synthetic test document</title><style>
    *{box-sizing:border-box}body{margin:0;padding:36px;font-family:"Liberation Sans",Arial,sans-serif;color:#1b1b1b;background:#fff}
    .sheet{position:relative;background:#fff;border:1px solid #999;padding:30px 34px 22px;width:760px}
    h1{font-size:23px;margin:0}h2{font-size:14px;font-weight:400;margin:4px 0 20px;color:#444}
    table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:8px 10px;font-size:15px;text-align:left}
    th{width:32%;font-weight:400;color:#444}footer{margin-top:20px;font-size:11px;color:#8a2a1c}
    ${LOOK[quality]}</style><div class="sheet">${body(printed)}<footer>${NOTICE}</footer></div>`;
}

async function draw(page: Page, printed: Printed, quality: Quality, path: string): Promise<string> {
  await page.setContent(html(printed, quality));
  if (quality === "clean") {
    await page.pdf({ path: `${directory}/${path}.pdf`, width: "832px", height: "700px", printBackground: true });
    return `${path}.pdf`;
  }
  const size = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 832, height: size });
  await page.screenshot({ path: `${directory}/${path}.jpg`, type: "jpeg", quality: quality === "photo" ? 55 : 75 });
  await page.setViewportSize({ width: 832, height: 400 });
  return `${path}.jpg`;
}

/** The values a perfect transcription returns. */
function expectedFields(printed: Printed): Record<string, string | null> {
  if (printed.kind === "electricity_bill") {
    const { consumer_name, consumer_number, service_address, utility_name, sanctioned_load_kw, bill_date } = printed;
    return { consumer_name, consumer_number, service_address, utility_name, sanctioned_load_kw, bill_date };
  }
  if (printed.kind === "identity_proof") {
    const { holder_name, id_kind, id_number, address } = printed;
    return { holder_name, id_kind, id_last4: id_number.slice(-4), address };
  }
  const { account_holder_name, account_number, ifsc, bank_name } = printed;
  return { account_holder_name, account_last4: account_number.slice(-4), ifsc, bank_name };
}

async function writeCase(page: Page, definition: CaseDefinition) {
  mkdirSync(`${directory}/${definition.code}`, { recursive: true });
  const documents = [];
  for (const [type, printed] of Object.entries(definition.documents)) {
    const file = await draw(page, printed, definition.quality, `${definition.code}/${type}`);
    // Only a document of the right type has fields to score.
    documents.push({ type, file, fields: printed.kind === type ? expectedFields(printed) : null });
  }
  const { code, pair, quality, record, expectedFindings } = definition;
  return { code, pair, quality, record, documents, findings: expectedFindings };
}

async function main() {
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 832, height: 400 }, deviceScaleFactor: 1.6 });
  const cases = [];
  for (const definition of CASES) cases.push(await writeCase(page, definition));
  const demo = [];
  for (const definition of DEMO_CASES) demo.push(await writeCase(page, definition));
  await browser.close();
  writeFileSync(
    `${directory}/ground-truth.json`,
    `${JSON.stringify({ version: DATASET_VERSION, referenceDate: REFERENCE_DATE, cases, demo }, null, 2)}\n`,
  );
  console.log(`Wrote ${cases.length} benchmark cases and ${demo.length} demo cases to ${directory}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
