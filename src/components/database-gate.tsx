import { getMissingUpdates } from "@/lib/supabase/database-status";
import { ErrorState } from "./states";

/** Shows the pages, or names the database files that still have to be run. */
export async function DatabaseGate({ children }: { children: React.ReactNode }) {
  const missing = await getMissingUpdates();
  if (missing.length === 0) return children;
  return (
    <ErrorState title="The database needs an update">
      SuryaFlow is newer than its database. Whoever manages Supabase should run{" "}
      {missing.map((file, index) => (
        <span key={file}>
          {index > 0 && ", then "}
          <code className="font-mono text-xs">supabase/{file}</code>
        </span>
      ))}{" "}
      once in the SQL editor, then reload this page. No records are lost.
    </ErrorState>
  );
}
