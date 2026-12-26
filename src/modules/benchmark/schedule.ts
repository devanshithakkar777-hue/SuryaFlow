export type Method = "manual" | "assisted";
export type Slot = { sequenceNo: number; round: number; caseCode: string; method: Method };

/**
 * The first half shows one case of each pair, the second half the other, with the methods
 * swapped. Within a round no case is seen twice, each pair is done once by each method, and
 * both methods have the same average position, so practice helps them equally.
 */
const ORDER: readonly [caseCode: string, method: Method][] = [
  ["A1", "manual"],
  ["A2", "assisted"],
  ["A3", "manual"],
  ["A4", "assisted"],
  ["A5", "manual"],
  ["A6", "assisted"],
  ["B1", "assisted"],
  ["B2", "manual"],
  ["B3", "assisted"],
  ["B4", "manual"],
  ["B5", "assisted"],
  ["B6", "manual"],
];
export const ROUND_LENGTH = ORDER.length;

/** Later rounds swap the methods. Their cases have been seen before, which is recorded. */
export function slotFor(sequenceNo: number): Slot {
  const round = Math.ceil(sequenceNo / ROUND_LENGTH);
  const [caseCode, method] = ORDER[(sequenceNo - 1) % ROUND_LENGTH];
  const swapped: Method = method === "manual" ? "assisted" : "manual";
  return { sequenceNo, round, caseCode, method: round % 2 === 1 ? method : swapped };
}

/** How well the participant knows the documents and the rules, recorded with every trial. */
export const FAMILIARITY = ["Built or tested this product", "Has seen the documents before", "New to both"] as const;
