export type NameMatch = "same" | "variant" | "different";

const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "shri", "shree", "sri", "smt", "kum", "kumari"]);

/** Lower-case words without titles or the respectful endings bhai and ben. */
function nameWords(name: string): string[] {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, " ")
    .split(/\s+/)
    .map((word) => word.replace(/(?<=\p{L}{3})(bhai|ben)$/u, ""))
    .filter((word) => word && !TITLES.has(word) && word !== "bhai" && word !== "ben");
}

/**
 * Compares two printed names. Word order, titles and bhai/ben do not matter.
 * "variant" means one name shortens the other, for example an initial for a middle name.
 */
export function compareNames(left: string, right: string): NameMatch {
  const a = nameWords(left);
  const b = nameWords(right);
  if (a.length === 0 || b.length === 0) return "different";
  if ([...a].sort().join(" ") === [...b].sort().join(" ")) return "same";
  // "Rajesh Kumar" and "Rajeshkumar" are the same words, spaced differently.
  if (a.join("") === b.join("")) return "same";

  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const unused = [...long];
  let fullWords = 0;
  // Whole words first, so an initial cannot use up a word that has an exact match.
  for (const word of [...short].sort((x, y) => y.length - x.length)) {
    let index = unused.indexOf(word);
    if (index >= 0) fullWords += 1;
    else index = unused.findIndex((other) => (word.length === 1 ? other.startsWith(word) : other === word[0]));
    if (index < 0) return "different";
    unused.splice(index, 1);
  }
  // One shared word, such as a surname, is not enough to call two names compatible.
  return fullWords >= 2 || (fullWords === 1 && short.length >= 2) ? "variant" : "different";
}
