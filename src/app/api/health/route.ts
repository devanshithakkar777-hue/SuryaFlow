import { createAdminClient } from "@/lib/supabase/admin";

// Without this, Next.js runs the query once at build time and serves that answer forever.
export const dynamic = "force-dynamic";

/**
 * For the uptime monitor, open without signing in. Reads one row from a reference table so the
 * database counts as used, and says only whether that worked.
 */
export async function GET() {
  let ok = false;
  try {
    const { error } = await createAdminClient()
      .from("utilities")
      .select("code")
      .limit(1)
      .abortSignal(AbortSignal.timeout(10_000));
    if (error) console.error("Health check failed", error);
    ok = !error;
  } catch (error) {
    console.error("Health check failed", error);
  }
  return Response.json(
    { status: ok ? "ok" : "unavailable" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
