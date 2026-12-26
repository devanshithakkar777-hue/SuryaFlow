export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** First value of a query parameter, trimmed. */
export function param(params: Awaited<SearchParams>, name: string): string {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function pageParam(params: Awaited<SearchParams>): number {
  const page = Number(param(params, "page"));
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
}

/** Builds a link to the same list with some parameters changed. Empty values are left out. */
export function listHref(path: string, params: Record<string, string | number>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value !== "") query.set(name, String(value));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** Escapes the wildcards of a LIKE pattern, so a search for "50%" means what it says. */
export function containsPattern(search: string): string {
  return `%${search.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`;
}
