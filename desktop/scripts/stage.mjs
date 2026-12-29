// Builds the web app in standalone mode and copies what the desktop app needs into desktop/app-server.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSettings } from "../config.mjs";

const desktop = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(desktop, "..");
const out = path.join(desktop, "app-server");

const envFiles = [".env", ".env.local", ".env.production", ".env.production.local"]
  .map((name) => path.join(repo, name))
  .filter(existsSync);
const known = [...envFiles.map((file) => parseSettings(readFileSync(file, "utf8"))), process.env];

const built = spawnSync(process.execPath, [path.join(repo, "node_modules/next/dist/bin/next"), "build"], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, SURYAFLOW_DESKTOP: "1", NEXT_TELEMETRY_DISABLED: "1" },
});
if (built.status !== 0) process.exit(built.status ?? 1);

/** Copies real files in place of links, which an installer cannot carry. */
function copy(from, to) {
  if (path.basename(from).startsWith(".env")) return;
  if (statSync(from).isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) copy(path.join(from, name), path.join(to, name));
  } else {
    cpSync(from, to, { dereference: true });
  }
}

rmSync(out, { recursive: true, force: true });
const standalone = path.join(repo, ".next/standalone");
for (const part of ["server.js", "package.json", ".next", "node_modules"]) {
  copy(path.join(standalone, part), path.join(out, part));
}
copy(path.join(repo, ".next/static"), path.join(out, ".next/static"));
// AI Evaluation reads these from disk, relative to the server folder.
for (const part of ["benchmark/v1", "benchmark/results"]) {
  copy(path.join(repo, part), path.join(out, part));
}

// Stop if a secret from this computer ended up in the files that would be shipped.
const secrets = ["SUPABASE_SECRET_KEY", "GEMINI_API_KEY", "SEED_PASSWORD"].flatMap((name) => {
  const values = [process.env[name]];
  for (const file of envFiles) {
    const line = readFileSync(file, "utf8").match(new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\r\\n]+)`, "m"));
    values.push(line?.[1].trim());
  }
  return values.filter((value) => value && value.length >= 8).map((value) => ({ name, value: Buffer.from(value) }));
});
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(file);
    else {
      const content = readFileSync(file);
      const hit = secrets.find((secret) => content.includes(secret.value));
      if (hit) {
        rmSync(out, { recursive: true, force: true });
        throw new Error(`${hit.name} was found in ${file}. Nothing was packaged.`);
      }
    }
  }
}
scan(out);

const supabaseUrl = known.map((settings) => settings.NEXT_PUBLIC_SUPABASE_URL).reverse().find(Boolean) ?? "";
writeFileSync(path.join(out, "build-info.json"), JSON.stringify({ supabaseUrl }));
console.log(`\nStaged desktop/app-server for ${supabaseUrl || "an unknown Supabase project"}. No secrets found in it.`);
