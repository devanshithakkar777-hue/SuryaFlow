// Pure helpers for the desktop shell, kept apart from Electron so `node --test` can check them.

/** The only settings the local server takes from the configuration file. */
export const SETTINGS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
];

export function parseSettings(text) {
  const settings = {};
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || !SETTINGS.includes(match[1])) continue;
    const value = match[2].replace(/^(["'])(.*)\1$/, "$2");
    if (value) settings[match[1]] = value;
  }
  return settings;
}

/** Says why the app cannot start with these settings, or returns null. */
export function settingsProblem(settings, builtFor) {
  if (!settings.SUPABASE_SECRET_KEY) return "SUPABASE_SECRET_KEY is missing.";
  const url = settings.NEXT_PUBLIC_SUPABASE_URL;
  if (url && builtFor && url.replace(/\/+$/, "") !== builtFor.replace(/\/+$/, "")) {
    return "NEXT_PUBLIC_SUPABASE_URL differs from the project this app was built for. Rebuild the app, or use that project's keys.";
  }
  return null;
}

export function isAppUrl(url, origin) {
  try {
    const { protocol, origin: other } = new URL(url);
    // A blob: address carries the origin of the page that made it.
    return (protocol === "http:" || protocol === "blob:") && other === origin;
  } catch {
    return false;
  }
}

/** Links handed to the Windows browser, mail or phone app. Nothing else leaves the window. */
export function isSafeExternalUrl(url) {
  try {
    return ["https:", "mailto:", "tel:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}
