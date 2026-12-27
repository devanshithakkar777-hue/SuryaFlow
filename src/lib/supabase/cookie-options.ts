/** The session is only read on the server, so scripts in the page never need the cookie. */
export const SESSION_COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
