import { app, BrowserWindow, Menu, session, shell, utilityProcess } from "electron";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isAppUrl, isSafeExternalUrl, parseSettings, settingsProblem } from "./config.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");
/** --dev runs `next dev` from the repository. --smoke starts, checks itself and quits. */
const dev = !app.isPackaged && process.argv.includes("--dev");
const smoke = process.argv.includes("--smoke");
const serverDir = app.isPackaged ? path.join(process.resourcesPath, "app-server") : path.join(here, "app-server");
const icon = path.join(here, "build", "icon.png");

let server = null;
let window = null;
let origin = "";
let quitting = false;

const userFile = (name) => path.join(app.getPath("userData"), name);

/** The installed app reads its keys from the user's own profile. Nothing secret is inside it. */
function settingsFile() {
  const own = userFile("suryaflow.env");
  if (process.env.SURYAFLOW_ENV_FILE) return process.env.SURYAFLOW_ENV_FILE;
  return existsSync(own) || app.isPackaged ? own : path.join(repo, ".env.local");
}

function loadSettings() {
  const file = settingsFile();
  if (!existsSync(file)) throw new Error(`Settings file not found:\n${file}`);
  const settings = parseSettings(readFileSync(file, "utf8"));
  const info = path.join(serverDir, "build-info.json");
  const builtFor = !dev && existsSync(info) ? JSON.parse(readFileSync(info, "utf8")).supabaseUrl : "";
  const problem = settingsProblem(settings, builtFor);
  if (problem) throw new Error(`${problem}\nSettings file:\n${file}`);
  return settings;
}

/** A port that is free right now, so another program on 3000 cannot get in the way. */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer(settings) {
  const port = await freePort();
  const script = dev ? path.join(repo, "node_modules", "next", "dist", "bin", "next") : path.join(serverDir, "server.js");
  if (!existsSync(script)) throw new Error(`The application files are missing:\n${script}\nRun: npm run desktop:build`);

  const log = userFile("server.log");
  writeFileSync(log, "");
  const child = utilityProcess.fork(script, dev ? ["dev", "-H", "127.0.0.1", "-p", String(port)] : [], {
    cwd: dev ? repo : serverDir,
    env: {
      ...process.env,
      ...settings,
      NODE_ENV: dev ? "development" : "production",
      HOSTNAME: "127.0.0.1", // this computer only, never the network
      PORT: String(port),
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: "pipe",
    serviceName: "SuryaFlow server",
  });
  server = child;
  let exited = false;
  child.stdout.on("data", (data) => appendFileSync(log, data));
  child.stderr.on("data", (data) => appendFileSync(log, data));
  child.once("exit", (code) => {
    exited = true;
    server = null;
    if (!quitting && window && origin) showError(`The local server stopped (code ${code}).`);
  });

  const address = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + (dev ? 180_000 : 60_000);
  while (Date.now() < deadline) {
    if (exited) throw new Error(`The local server could not start. Details:\n${log}`);
    try {
      const response = await fetch(`${address}/login`, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
      if (response.status < 500) return address;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The local server did not answer in time. Details:\n${log}`);
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title, message) {
  const html = `<!doctype html><meta charset="utf-8"><title>SuryaFlow</title>
<body style="font:15px/1.6 'Segoe UI',sans-serif;background:#f7f5f0;color:#22272b;padding:12vh 10vw">
<h1 style="color:#18795c;font-size:22px">${escapeHtml(title)}</h1>
<p style="white-space:pre-wrap">${escapeHtml(message)}</p>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function showError(message) {
  return window?.loadURL(page("SuryaFlow could not start", `${message}\n\nClose SuryaFlow and open it again after fixing this.`));
}

const webPreferences = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webviewTag: false,
  plugins: true, // the built-in PDF viewer, for document previews
};

/** Applies to the main window and to every window the app opens from it. */
function guard(contents) {
  const stay = (event, url) => {
    if (isAppUrl(url, origin)) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
  };
  contents.on("will-navigate", stay);
  contents.on("will-redirect", (event) => {
    if (event.isMainFrame) stay(event, event.url);
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url, origin)) {
      return { action: "allow", overrideBrowserWindowOptions: { icon, autoHideMenuBar: true, webPreferences } };
    }
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
}

function createWindow() {
  window = new BrowserWindow({
    title: "SuryaFlow",
    width: 1366,
    height: 850,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    icon,
    backgroundColor: "#f7f5f0",
    autoHideMenuBar: true,
    webPreferences,
  });
  window.once("ready-to-show", () => {
    if (smoke) return;
    window.maximize();
    window.show();
  });
  window.on("closed", () => (window = null));
}

async function smokeTest() {
  const problems = [];
  window.webContents.on("console-message", (event) => {
    if (event.level === "error") problems.push(event.message);
  });
  await window.loadURL(`${origin}/`);
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const found = await window.webContents.executeJavaScript(`(async () => {
    const links = [...document.querySelectorAll('link[rel="stylesheet"], script[src]')].map((e) => e.href || e.src);
    const statuses = await Promise.all(links.map((url) => fetch(url).then((r) => r.status)));
    return {
      path: location.pathname,
      title: document.title,
      assets: links.length,
      broken: statuses.filter((status) => status !== 200).length,
      styleRules: [...document.styleSheets].reduce((n, sheet) => n + sheet.cssRules.length, 0),
      hasForm: !!document.querySelector('input[type="password"]'),
      nodeInPage: typeof require !== "undefined" || typeof process !== "undefined",
    };
  })()`);
  const ok = found.path === "/login" && found.assets > 0 && !found.broken && found.styleRules > 0 &&
    found.hasForm && !found.nodeInPage && problems.length === 0;
  return { ok, origin, ...found, problems };
}

async function main() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: "editMenu" },
      {
        label: "View",
        submenu: [
          { label: "Back", accelerator: "Alt+Left", click: () => window?.webContents.navigationHistory.goBack() },
          { role: "reload" },
          { type: "separator" },
          { role: "resetZoom" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { role: "togglefullscreen" },
        ],
      },
      { role: "windowMenu" },
    ]),
  );
  // Pages may copy text (customer messages). Camera, location and the rest are refused.
  const allowed = (contents, permission) =>
    permission === "clipboard-sanitized-write" && !!contents && isAppUrl(contents.getURL(), origin);
  session.defaultSession.setPermissionRequestHandler((contents, permission, done) => done(allowed(contents, permission)));
  session.defaultSession.setPermissionCheckHandler((contents, permission) => allowed(contents, permission));

  createWindow();
  let result;
  try {
    if (!smoke) await window.loadURL(page("Starting SuryaFlow", "Starting the local server."));
    origin = await startServer(loadSettings());
    if (smoke) result = await smokeTest();
    else await window?.loadURL(`${origin}/`);
  } catch (error) {
    if (smoke) result = { ok: false, error: String(error.message ?? error) };
    else await showError(String(error.message ?? error));
  }
  if (smoke) {
    // A Windows .exe prints nothing to the terminal, so the result is also written to a file.
    writeFileSync(userFile("smoke.json"), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    quitting = true;
    server?.kill();
    app.exit(result.ok ? 0 : 1);
  }
}

app.on("web-contents-created", (_event, contents) => guard(contents));
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  quitting = true;
  server?.kill();
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  void app.whenReady().then(main);
}
