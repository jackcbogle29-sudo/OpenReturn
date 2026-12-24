/* The two changes the year-over-year test makes to a mirrored pair: an ordinary year, and a missing document. */

import {
  isBusinessFactKey,
  isDependentFactKey,
  isDividendFactKey,
  isInterestFactKey,
  isK1FactKey,
  isRentalFactKey,
  isRetirementDistributionFactKey,
  isW2FactKey,
  type TaxFactRow,
} from "../../src/facts/index.js";
import { roundToPlaces } from "../../src/money.js";

/* The same numbers on every run. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

const NAMES = new Set(["name", "entityName"]);
/* A carryover is one number: last year's return and this year's facts state the same. */
const SAME = new Set(["returnYear", "suspendedPassiveLoss"]);
const PAY = new Set(["line1z", "w2Employers"]);

/*
 * An ordinary year: each 2024 amount is 80% to 130% of the 2025 one, and each
 * payer is printed in another way. Pay is at most 120%: a fall of a fifth is asked about.
 * The tax withheld follows the wages within 10%, and Form 1040 line 9 is added up again.
 */
export function ordinaryYear(last: readonly TaxFactRow[], seed: number): TaxFactRow[] {
  const random = seeded(seed);
  const spelled = (name: string): string => {
    const way = Math.floor(random() * 4);
    return [
      name,
      name.toUpperCase(),
      `${name}, Inc.`,
      `${name.replace(/\bNational\b/i, "Natl")} N.A.`,
    ][way]!;
  };
  const moved = (value: unknown, key = "", isPay = PAY.has(key)): unknown => {
    if (typeof value === "number" && !SAME.has(key)) {
      return roundToPlaces(value * (0.8 + random() * (isPay ? 0.4 : 0.5)), 0);
    }
    if (typeof value === "string" && NAMES.has(key)) return spelled(value);
    if (Array.isArray(value)) return value.map((item) => moved(item, "", isPay));
    if (value === null || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [
        name,
        moved(item, name, isPay || PAY.has(name)),
      ]),
    );
  };
  return last.map((row) => {
    const value = moved(row.value) as { lines?: Record<string, number> };
    const { lines } = value;
    const before = (row.value as { lines?: Record<string, number> }).lines;
    if (lines?.line1z && lines.line25d) {
      const rate = (lines.line1z / before!.line1z!) * (0.9 + random() * 0.2);
      lines.line25d = roundToPlaces(before!.line25d! * rate, 0);
    }
    if (lines?.line9 !== undefined) {
      const parts = ["1z", "2b", "3b", "4b", "5b", "6b", "7", "8"];
      lines.line9 = parts.reduce((total, part) => total + (lines[`line${part}`] ?? 0), 0);
    }
    return { ...row, value };
  });
}

/* The kind of question that a removed fact must raise. */
const REMOVABLE: ReadonlyArray<[kind: string, isKind: (key: string) => boolean]> = [
  ["wages", isW2FactKey],
  ["interest", isInterestFactKey],
  ["dividends", isDividendFactKey],
  ["retirement", isRetirementDistributionFactKey],
  ["k1", isK1FactKey],
  ["rental", isRentalFactKey],
  ["business", isBusinessFactKey],
  ["dependent", isDependentFactKey],
];

export const kindOfDocument = ({ key }: TaxFactRow): string | undefined =>
  REMOVABLE.find(([, isKind]) => isKind(key))?.[0];
