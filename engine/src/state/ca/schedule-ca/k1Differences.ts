/*
 * The K-1s' California differences on lines 2, 3 and 7a. Lines 2 and 3 take
 * column (c) of the interest and dividend lines of each California Schedule
 * K-1, "column B or column C, whichever is applicable"
 * (ca-565-sched-k1-inst-2025::sec::line-5-interest-income::b01,
 * ::line-6-dividends::b01). The owner states them on the K-1's holding
 * (facts/kinds/k1Holding.ts); 0 is an answer, so the federal amount never
 * stands for California's without the owner's word. Line 7a waits for a K-1's
 * California gain (capitalGain.ts).
 */

import type { Route } from "../../../federal/passThrough/routes.js";
import { atLeast, roundDollars, sum } from "../../../money.js";
import type { ResolverInputs } from "../../../resolverInputs.js";
import { statedByK1, type CaliforniaK1Field } from "../k1California.js";
import { k1GainsBeforeScheduleD } from "../schedule-d-ca/mustFile.js";

/* Column B and column C, each added over the K-1s, cents kept; "waits" while a K-1 does not state one. */
export type K1Difference = { subtraction: number; addition: number } | "waits";

export interface K1DifferencesInfo {
  /** Line 2 columns B and C: the K-1s' interest, tax-exempt interest included. */
  caK1Interest?: K1Difference;
  /** Line 3 columns B and C: the K-1s' dividends. */
  caK1Dividends?: K1Difference;
  /** Line 7a: true while a K-1's California capital gain decides whether Schedule D (540) files and is not stated. */
  caK1GainWaits?: boolean;
}

type Source = [route: Route, field: CaliforniaK1Field];

/*
 * Line 2: the taxable interest's difference, and the tax-exempt interest that
 * California taxes ("Non-California bonds if the interest was passed through
 * to you from S corporations, trusts, partnerships",
 * ca-540-sched-ca-inst-2025::sec::line-2-taxable-interest::b03).
 */
const INTEREST: readonly Source[] = [
  ["interest_list", "californiaInterestAdjustment"],
  ["form_1040_line_2a", "californiaTaxExemptInterestAdjustment"],
];
const DIVIDENDS: readonly Source[] = [["dividend_list", "californiaDividendAdjustment"]];

/* Each K-1 is its own entry: one K-1's subtraction never nets another's addition. */
function differenceOf(inputs: ResolverInputs, sources: readonly Source[]) {
  const stated = sources.map(([route, field]) => statedByK1(inputs, [route], field));
  const waitingKeys = stated.flatMap((each) => each.waitingKeys);
  const amounts = stated.flatMap((each) => each.amounts);
  const difference: K1Difference =
    waitingKeys.length > 0
      ? "waits"
      : {
          subtraction: sum(...amounts.map((amount) => atLeast(0, -amount))),
          addition: sum(...amounts.map((amount) => atLeast(0, amount))),
        };
  return { difference, waitingKeys };
}

/* The K-1s' interest and dividend differences, for the lines and for FTB 3526 line 4a. */
export function k1PortfolioDifferences(inputs: ResolverInputs) {
  return { interest: differenceOf(inputs, INTEREST), dividends: differenceOf(inputs, DIVIDENDS) };
}

/* The slots, and the holdings that Schedule CA asks. */
export function resolveK1Differences(
  inputs: ResolverInputs,
): K1DifferencesInfo & { k1MissingInputs: string[] } {
  const { interest, dividends } = k1PortfolioDifferences(inputs);
  const gains = k1GainsBeforeScheduleD(inputs);
  return {
    caK1Interest: interest.difference,
    caK1Dividends: dividends.difference,
    caK1GainWaits: gains.length > 0,
    k1MissingInputs: [...interest.waitingKeys, ...dividends.waitingKeys, ...gains],
  };
}

/* The K-1s' part of one column, rounded; blank when 0, "waits" while a K-1 does not state it. */
export function k1Column(
  difference: K1Difference | undefined,
  side: "subtraction" | "addition",
): number | "waits" | undefined {
  if (difference === undefined || difference === "waits") return difference;
  const amount = roundDollars(difference[side]);
  return amount > 0 ? amount : undefined;
}
