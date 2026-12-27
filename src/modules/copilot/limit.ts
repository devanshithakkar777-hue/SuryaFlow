const WINDOW_MS = 5 * 60_000;
const MAX_QUESTIONS = 20;

/**
 * Limits questions per member in this server process. A restart clears it, and two servers would
 * each keep their own count. That is enough to stop a stuck page from using up the AI quota.
 */
export function createLimiter(max = MAX_QUESTIONS, windowMs = WINDOW_MS) {
  const asked = new Map<string, number[]>();
  return (memberId: string, now = Date.now()): boolean => {
    for (const [id, times] of asked) if (times.at(-1)! <= now - windowMs) asked.delete(id);
    const recent = (asked.get(memberId) ?? []).filter((time) => time > now - windowMs);
    if (recent.length >= max) return false;
    asked.set(memberId, [...recent, now]);
    return true;
  };
}

export const mayAsk = createLimiter();
