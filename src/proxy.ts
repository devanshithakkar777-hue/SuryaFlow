import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/content-security";
import { env } from "@/lib/env";
import { SESSION_COOKIE } from "@/lib/supabase/cookie-options";

/**
 * Refreshes the session cookie, sends signed-out visitors to /login and sets the script policy.
 * The redirect is a convenience only: every page and action checks access again, and the database
 * enforces it.
 */
export async function proxy(request: NextRequest) {
  const policy = contentSecurityPolicy({
    nonce: Buffer.from(crypto.randomUUID()).toString("base64"),
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    dev: process.env.NODE_ENV === "development",
  });
  /** Continues to the page. The page needs the policy as well, to read the nonce from it. */
  const proceed = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", policy);
    const next = NextResponse.next({ request: { headers } });
    next.headers.set("Content-Security-Policy", policy);
    return next;
  };
  let response = proceed();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: SESSION_COOKIE,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = proceed();
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Stops shared caches from storing a response that carries a session.
          for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && request.nextUrl.pathname !== "/login") {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|api/health$).*)"],
};
