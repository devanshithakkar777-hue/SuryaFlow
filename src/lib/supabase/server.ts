import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { SESSION_COOKIE } from "./cookie-options";
import { limitFetch } from "./limit-fetch";
import type { Database } from "./database.types";

/** Shared by every page this server renders. */
const queuedFetch = limitFetch(4);

/** Client that acts as the signed-in member. Row-level security applies. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: SESSION_COOKIE,
      global: { fetch: queuedFetch },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot write cookies. src/proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}
