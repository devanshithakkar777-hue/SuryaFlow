/** Decides where the hosted check may run. Kept apart from the check so that a test can try to fool it. */
export const PRACTICE_APP = "https://suryaflow.onrender.com";
/** The project with the saved timed results. Nothing may be added to it. */
export const RESULTS_PROJECT = "hfmehljumdtltffpxcfw";

const isLocal = (url: string) => ["127.0.0.1", "localhost"].includes(new URL(url).hostname);

/**
 * Returns the start of the name of the session cookie that the app must set. The cookie carries the
 * name of the project that the app really uses, which the settings on this computer cannot prove.
 */
export function checkTarget({ app, supabaseUrl, local }: { app: string; supabaseUrl: string; local: boolean }): string {
  if (!URL.canParse(app) || !URL.canParse(supabaseUrl)) {
    throw new Error("The address of the app or of Supabase is missing. Run this in the suryaflow-rehearsal folder.");
  }
  const { hostname, protocol } = new URL(supabaseUrl);
  if (local) {
    if (!isLocal(app) || !isLocal(supabaseUrl)) throw new Error("With --local, the app and Supabase must both be on this computer.");
    return `sb-${hostname.split(".")[0]}-auth-token`;
  }
  if (app !== PRACTICE_APP) throw new Error(`This check only runs against ${PRACTICE_APP}.`);
  const project = /^([a-z0-9]{20})\.supabase\.co$/.exec(hostname)?.[1];
  if (!project || protocol !== "https:") throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a hosted Supabase project.");
  if (project === RESULTS_PROJECT) {
    throw new Error("This folder uses the project with the timed results. Run this in the suryaflow-rehearsal folder.");
  }
  return `sb-${project}-auth-token`;
}
