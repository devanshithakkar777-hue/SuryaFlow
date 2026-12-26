export type MessageProblem = { level: "block" | "warn"; text: string };

const INDIC_DIGITS = /[०-९૦-૯]/g;
const toLatin = (digit: string) => {
  const code = digit.charCodeAt(0);
  return String(code - (code >= 0x0ae6 ? 0x0ae6 : 0x0966));
};

/**
 * Whether a text holds something shaped like an Aadhaar, PAN, bank account, IFSC or consumer number.
 * The database function private.has_private_number applies the same rule.
 */
export function hasPrivateNumber(text: string, contactPhone: string | null): boolean {
  const body = (contactPhone ? text.replaceAll(contactPhone, " ") : text).replace(INDIC_DIGITS, toLatin);
  return (
    /\d{4}[ -]\d{4}[ -]\d{4}/.test(body) ||
    /\b([A-Z]{5}\d{4}[A-Z]|[A-Z]{4}0[A-Z0-9]{6})\b/i.test(body) ||
    (body.match(/\d{9,}/g) ?? []).some((run) => !/^(91)?[6-9]\d{9}$/.test(run))
  );
}

const NEGATED = /\b(cannot|can't|not|never|no|don't|won't)\b|नहीं|નથી|નહીં|શકતા ન/i;
const GUARANTEE = /\b(guarantee\w*|assured?|100 ?%|definitely|surely)|गारंटी|गारन्टी|ગેરંટી|ગૅરંટી/i;
const SUBSIDY = /\bsubsid(y|ies)\b|\bCFA\b|सब्सिडी|સબસિડી|સબ્સિડી/i;
const SUBSIDY_OUTCOME =
  /\b(will|shall|approved|sanctioned|credited|released|confirmed|eligible|entitled|within|by next)\b|मिलेगी|आएगी|मंज़ूर|मंजूर|स्वीकृत|મળશે|આવશે|મંજૂર/i;
const PAYMENT_PROMISE = /\b(payment|money|amount|refund)\b.*\b(will|shall)\b.*\b(credited|paid|received|come|reach|released|refunded)\b/i;
const OFFICIAL_CLAIM =
  /\b(government|ministry|MNRE|DISCOM|electricity company|portal|DGVCL|MGVCL|PGVCL|UGVCL|Torrent)\b.*\b(approved|confirmed|rejected|sanctioned|cleared|delayed|accepted)\b/i;
const DELIVERY_CLAIM = /\b(delivered|automatic(ally)? (message|sent)|official (message|notice))\b/i;

/**
 * Finds wording a customer message must not contain. It matches common phrases only, so it supports
 * the person who reviews the message and does not replace them. Sentences are checked one by one, and
 * a sentence such as "we cannot guarantee a subsidy" passes.
 */
export function checkMessage(text: string, contactPhone: string | null): MessageProblem[] {
  const problems: MessageProblem[] = [];
  const add = (level: MessageProblem["level"], message: string) => {
    if (!problems.some((problem) => problem.text === message)) problems.push({ level, text: message });
  };
  if (/\[[^\]]*\]/.test(text)) add("block", "Fill in or remove every part in square brackets.");
  if (hasPrivateNumber(text, contactPhone)) {
    add("block", "Remove the identity, bank or consumer number. It does not belong in a message.");
  }
  for (const sentence of text.split(/[.!?।\n]+/)) {
    // Names from the record are quoted in the templates. They are not claims.
    const claim = sentence.replace(/"[^"]*"/g, "");
    if (NEGATED.test(claim)) continue;
    if (GUARANTEE.test(claim)) add("block", "Remove the guarantee. We cannot promise an outcome.");
    if (SUBSIDY.test(claim) && SUBSIDY_OUTCOME.test(claim)) {
      add("block", "Do not say that a subsidy is approved, will be paid, or that the customer is eligible.");
    }
    if (PAYMENT_PROMISE.test(claim)) add("block", "Do not promise a payment.");
    if (OFFICIAL_CLAIM.test(claim)) {
      add("warn", "This speaks for the government or electricity company. Keep it only if you have evidence.");
    }
    if (DELIVERY_CLAIM.test(claim)) add("warn", "This may look like an official or automatic message.");
  }
  return problems;
}
