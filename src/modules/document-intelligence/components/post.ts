export type PostResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Posts to one of our routes and always returns a result, including when the network fails. */
export async function postForResult<T>(url: string, body?: FormData): Promise<PostResult<T>> {
  try {
    const response = await fetch(url, { method: "POST", body });
    // An expired session redirects to the sign-in page, which is not JSON.
    if (response.redirected) return { ok: false, error: "Sign in again, then retry." };
    const data = await response.json();
    return response.ok ? { ok: true, data } : { ok: false, error: data.error ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, error: "The server could not be reached. Check your connection and try again." };
  }
}
