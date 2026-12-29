/**
 * A fetch that lets only a few requests run at once. A page asks the database many questions
 * together, and on a small database they slow each other past the statement time limit. Waiting
 * here does not count against that limit.
 */
export function limitFetch(limit: number, send: typeof fetch = fetch): typeof fetch {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (input, init) => {
    // A finished request hands its place to the next one, so `running` stays as it is.
    if (running >= limit) await new Promise<void>((resume) => waiting.push(resume));
    else running += 1;
    try {
      return await send(input, init);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}
