/**
 * Builds the two submission PDFs from the Markdown in handover/.
 * Needs three packages that the app does not use: npm i --no-save marked mermaid playwright
 * Run: node scripts/build-handover-pdf.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { marked } = require("marked");
const H = new URL("../handover/", import.meta.url).pathname;
const read = (file) => readFileSync(H + file, "utf8");
const NAME = "SuryaFlow-Technical-Documentation-and-Evaluation-Evidence";
const NOTE = "SuryaFlow-One-Page-Assignment-Note";

const SECTIONS = [
  "report-status.md", "04-ARCHITECTURE.md", "08-AI-AUTOMATION-AND-EVALUATION.md", "09-TESTING-AND-QUALITY-REPORT.md",
  "10-SECURITY-AND-PRIVACY.md", "11-DEPLOYMENT-AND-MAINTENANCE.md", "12-KNOWN-LIMITATIONS.md",
  "05-INSTALLATION-AND-SETUP.md", "release/RELEASE-MANIFEST.md",
];
const CAPTIONS = [
  ["sign-in", "Sign-in page."],
  ["overview", "Overview: deadlines, stages and what needs action (owner)."],
  ["application-workspace", "Application workflow: stage, documents and next action."],
  ["mismatch-found", "A fixed rule flags a wrong value. Typed by hand: AI had no key in this run."],
  ["document-verified", "A person has verified the document."],
  ["monitoring", "Monitoring: reason, next step and responsible person."],
  ["customer-message", "Customer message reviewed by staff, to be sent by them."],
  ["ask-suryaflow", "Ask SuryaFlow answering from records, without an AI summary."],
  ["ai-evaluation", "AI Evaluation on a local copy: AI-alone results; no timed round in this database."],
  ["technician-tasks", "Field technician: own tasks only (phone-sized window)."],
  ["technician-phone", "Field technician: one task (phone-sized window)."],
];

// Links to other files cannot work inside a PDF, so only their text is kept.
const forPrint = (text) => text.replace(/\[([^\]]+)\]\((?!https?:)[^)]*\)/g, "$1").replace(/!\[[^\]]*\]\([^)]*\)/g, "");
const evidence = () => {
  let out = "# Appendix: test logs and results\n\n";
  for (const file of readdirSync(H + "evidence/test-results").sort())
    out += `## ${file}\n\n\`\`\`text\n${read(`evidence/test-results/${file}`).trim()}\n\`\`\`\n\n`;
  const rules = read("evidence/benchmark-results/monitoring-rules-2026-12-29.md").split("## Cases")[0];
  out += "## Monitoring rules, summary\n\n" + rules.replace(/^# .*\n/, "") + "The 47 cases are listed in `handover/evidence/benchmark-results/`, with the raw benchmark files.\n\n";
  const copilot = read("evidence/benchmark-results/copilot-rules-2026-12-29.txt").trim();
  return out + "## Ask SuryaFlow, rules only\n\n```text\n" + copilot + "\n```\n";
};

const source = [
  "# SuryaFlow\n\n**Technical Documentation and Evaluation Evidence**\n\n29 December 2026. Application code `8ccbe52`, branch `claude/project-thread-ycu371`. All data is synthetic.",
  ...SECTIONS.map((file) => forPrint(read(file)).trim()),
  evidence().trim(),
];
const screenshots = "# Appendix: screenshots\n\nAll are **local, automated browser captures** with synthetic data, not the hosted application. Long pages show the top part.";
const desktop = forPrint(read("appendix-desktop.md")).trim();
writeFileSync(
  `${H}${NAME}.md`,
  [...source, screenshots + "\n\n" + CAPTIONS.map(([f, c]) => `![${c}](evidence/screenshots/${f}.png)\n\n*${c}*`).join("\n\n"), desktop].join("\n\n---\n\n") + "\n",
);

const html = (text) =>
  marked.parse(text).replace(/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g, '<pre class="mermaid">$1</pre>');
const section = (inner) => `<section>${inner.replace("<h2>Application lifecycle", '<h2 style="break-before:page">Application lifecycle')}</section>`;
const [cover, ...rest] = source;
const titles = [...rest, screenshots, desktop].map((text) => text.split("\n")[0].replace(/^# /, ""));
const figures = CAPTIONS.map(([file, caption]) => {
  const data = readFileSync(`${H}evidence/screenshots/${file}.png`).toString("base64");
  return `<figure class="${file.startsWith("technician") ? "phone" : ""}"><img src="data:image/png;base64,${data}"><figcaption>${caption}</figcaption></figure>`;
}).join("");
const body =
  `<div class="cover">${html(cover)}<h2>Contents</h2><ol>${titles.map((t) => `<li>${t}</li>`).join("")}</ol></div>` +
  rest.map((text) => section(html(text))).join("") +
  section(html(screenshots) + `<div class="shots">${figures}</div>`) +
  section(html(desktop));

const base = `body{font:10pt/1.45 Helvetica,Arial,sans-serif;color:#17211f;margin:0}a{color:#18795c}
h1{font-size:17pt;color:#102c26;border-bottom:2px solid #f4ad38;padding-bottom:4px;margin:0 0 10px}
h2{font-size:12pt;color:#18795c;margin:14px 0 6px}h1,h2,h3{break-after:avoid}
table{border-collapse:collapse;width:100%;font-size:8.5pt;margin:8px 0}th{background:#eef3f0}
td,th{border:1px solid #ccd5d1;padding:2px 6px;text-align:left;vertical-align:top;overflow-wrap:break-word}thead:has(th:empty){display:none}tr{break-inside:avoid}
pre,code{font-family:monospace;font-size:8pt}pre{background:#f4f6f4;padding:8px;white-space:pre-wrap;overflow-wrap:anywhere}`;
const report = `section{break-before:page}.cover h1{font-size:30pt}
.mermaid{background:none;text-align:center;break-inside:avoid}.mermaid svg{max-height:82mm;max-width:100%}
.shots{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;align-items:start}figure{margin:0;break-inside:avoid}
img{display:block;width:100%;aspect-ratio:16/11;object-fit:cover;object-position:top;border:1px solid #ccd5d1}
.phone img{width:auto;height:52mm;aspect-ratio:9/16;margin:0 auto}figcaption{font-size:8pt;margin-top:3px}`;
const note = `body{font-size:9.6pt;line-height:1.38}h1{font-size:22pt;border:0;margin:0}
h1+p{margin:0;padding-bottom:6px;border-bottom:2px solid #f4ad38;color:#18795c}
h2{font-size:10.5pt;margin:8px 0 2px}p,ul,ol{margin:0 0 3px}ul,ol{padding-left:16px}`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<!doctype html><meta charset="utf-8"><style>${base}${report}</style>${body}`);
await page.addScriptTag({ path: require.resolve("mermaid/dist/mermaid.min.js") });
await page.evaluate(async () => {
  window.mermaid.initialize({ startOnLoad: false, theme: "neutral" });
  await window.mermaid.run({ querySelector: ".mermaid" });
});
await page.pdf({
  path: `${H}${NAME}.pdf`, format: "A4", printBackground: true,
  margin: { top: "14mm", bottom: "16mm", left: "14mm", right: "14mm" }, displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#666">SuryaFlow · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
});
await page.setContent(`<!doctype html><meta charset="utf-8"><style>${base}${note}</style>${html(read(`${NOTE}.md`))}`);
await page.pdf({ path: `${H}${NOTE}.pdf`, format: "A4", margin: { top: "14mm", bottom: "14mm", left: "17mm", right: "17mm" } });
await browser.close();
