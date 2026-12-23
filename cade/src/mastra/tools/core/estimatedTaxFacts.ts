import {
  estimatedTaxFactShape,
  estimatedTaxKeysLike,
  getEstimatedTaxPaymentFacts,
  isCalendarDay,
  isEstimatedTaxPaymentFactKey,
  type EstimatedTaxPaymentFactValue,
} from "@openreturn/engine/facts";

interface StatedFact {
  category: string;
  key: string;
  value?: unknown;
}

const CATEGORY = "estimated_payments";

/* The other questions whose facts can be in the category: a key of theirs is not a misnamed payment. */
const OTHER_QUESTIONS = new Set([
  "prior_year",
  "federal_return",
  "ca_return",
  "ca_withholding",
  "state_local_tax",
]);

/* A key that no form reads, in the category or named like one of its keys: the amount would leave the return. */
function unknownKeyRefusal({ category, key }: StatedFact): string | undefined {
  const alike = estimatedTaxKeysLike(key);
  const misnamed = category === CATEGORY && !OTHER_QUESTIONS.has(key.split(".")[0]);
  if (alike.length === 0 && !misnamed) return undefined;
  const payments = [
    ...estimatedTaxKeysLike("estimated_tax"),
    ...estimatedTaxKeysLike("ca_payments"),
  ];
  const keys = alike.length > 0 ? alike : payments;
  return `No form reads "${key}". Record it under one of these keys: ${keys.join(", ")}. A fact that is no estimated tax fact goes in its own category.`;
}

/*
 * The four 2025 payments were due from April 15, 2025 to January 15, 2026
 * (irs-2210-inst-2025::sec::table-1-estimated-tax-payments::b01), and the last
 * one for 2024 on January 15, 2025. A payment outside those days is often for
 * another year, and its date cannot say: the user must.
 */
const LAST_DUE_DAY_FOR_2024 = "2025-01-15";
const LAST_DUE_DAY_FOR_2025 = "2026-01-15";

function otherYearRefusal(key: string, day: string, value: unknown): string | undefined {
  if (!isEstimatedTaxPaymentFactKey(key)) return undefined;
  if (day > LAST_DUE_DAY_FOR_2024 && day <= LAST_DUE_DAY_FOR_2025) return undefined;
  if ((value as EstimatedTaxPaymentFactValue).taxYear === 2025) return undefined;
  return `"${key}" was paid on ${day}: a payment made by ${LAST_DUE_DAY_FOR_2024} is usually the last one for 2024, and one after ${LAST_DUE_DAY_FOR_2025} is usually for 2026 or goes with an extension (estimated_tax.extension_payment). Ask the user which tax year it was for. For 2025, record it again with taxYear: 2025 in the value.`;
}

/*
 * Why record-tax-facts does not take an estimated tax fact; undefined when a
 * form reads it. A form counts one it cannot read as none, with no word.
 */
export function estimatedTaxRefusal(fact: StatedFact): string | undefined {
  const { key, value } = fact;
  const shape = estimatedTaxFactShape(key);
  if (shape === undefined) return unknownKeyRefusal(fact);
  const fits = shape.fits(value);
  const day = fits ? shape.dayOf?.(value) : undefined;
  if (!fits || (day !== undefined && !isCalendarDay(day))) {
    return `"${key}" holds ${shape.holds}; got ${JSON.stringify(value)}.`;
  }
  return day === undefined ? undefined : otherYearRefusal(key, day as string, value);
}

const inWords = ({ amount, date }: EstimatedTaxPaymentFactValue) =>
  `$${amount}${date === undefined ? "" : ` on ${date}`}`;

/*
 * A payment under a key that holds another payment replaces it: two payments
 * (the second quarter, the spouse's) would count as one. The same amount can
 * take its day later, and a 0 takes a payment back, which is how one is
 * corrected. `held` are the facts now under the keys.
 */
export function replacedPaymentRefusals(
  facts: readonly StatedFact[],
  held: readonly StatedFact[],
): string[] {
  const payments = (rows: readonly StatedFact[]) =>
    getEstimatedTaxPaymentFacts(rows.map(({ key, value }) => ({ key, value })));
  const heldByKey = new Map(payments(held).map(({ key, value }) => [key, value]));
  return payments(facts).flatMap(({ key, value }) => {
    const before = heldByKey.get(key);
    if (before === undefined) return [];
    const takesItsDay = !isCalendarDay(before.date) || value.date === before.date;
    if (value.amount === before.amount && takesItsDay) return [];
    return [
      `"${key}" already holds a payment of ${inWords(before)}, and this one of ${inWords(value)} would replace it. A different payment gets a key of its own, such as "${key}-2". To correct the first, record "${key}" as 0, then record it again.`,
    ];
  });
}
