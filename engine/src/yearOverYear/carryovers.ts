/* What last year's return carries into this one, held against what the taxpayer stated. */

import {
  getGovernmentPaymentsFacts,
  PRIOR_YEAR_RETURN_KEYS,
  readTraditionalIraFact,
  type PriorYearForm8606ReturnFactValue,
} from "../facts/index.js";
import { formatDollars, numberOrBlank, sum } from "../money.js";
import { resolvePriorYearFacts } from "../worksheets/priorYear/index.js";
import type { SourcePair } from "./sources.js";
import { TAX_ON_A_DOLLAR, type Change } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

/* A smaller difference is rounding, or not worth a question. */
const WORTH_ASKING = 100;

const change = (id: string, prior: number, current: number | null, ask: string): Change => ({
  id,
  ask,
  prior,
  current,
  when: "settled",
  stake: Math.abs(prior - (current ?? 0)) * TAX_ON_A_DOLLAR,
});

/* One amount, or the rows of a net operating loss carryover together. */
function amountOf(value: unknown): number | undefined {
  if (!Array.isArray(value)) return numberOrBlank(value);
  return sum(...value.map((row) => row?.carryoverTo2025 ?? row?.carryoverFrom2024));
}

/* Two stated amounts: no later document changes that they differ, and one question holds them all. */
function conflict(id: string, prior: unknown, stated: unknown, source: string): Change[] {
  const [before, now] = [amountOf(prior), amountOf(stated)];
  if (before === undefined || now === undefined) return [];
  if (Math.abs(before - now) < WORTH_ASKING) return [];
  const ask = `$${formatDollars(before)} (${source}), and you told us $${formatDollars(now)}`;
  return [{ ...change(id, before, now, ask), when: "now", group: "carryovers" }];
}

/*
 * A stated fact beats the one last year's return gives, so a mistaken "no" drops
 * a carryover without a word. Every amount the return derives is checked: the
 * derivation is run on last year's return alone, so there is no list to keep.
 */
function statedAgainstTheReturn({ scenario, fact }: ThisYear): Change[] {
  const lastOnly = scenario.facts.filter(({ key }) => key.startsWith("prior_year_return."));
  return resolvePriorYearFacts(lastOnly).derived.flatMap(({ key, value, sourceNote }) =>
    conflict(`carry.${key}`, value, fact(key), sourceNote),
  );
}

/* IRA money that was taxed already. With too little of it on this return, it is taxed twice. */
function iraBasis({ scenario, fact }: ThisYear): Change[] {
  const factByKey = new Map(scenario.facts.map((row) => [row.key, row.value]));
  return (["taxpayer", "spouse"] as const).flatMap((owner) => {
    const { form8606Taxpayer, form8606Spouse } = PRIOR_YEAR_RETURN_KEYS;
    const last = fact(owner === "taxpayer" ? form8606Taxpayer : form8606Spouse) as
      PriorYearForm8606ReturnFactValue | undefined;
    const stated = readTraditionalIraFact(factByKey, owner)?.basisPriorYears;
    return conflict(`carry.ira_basis.${owner}`, last?.line14, stated, "2024 Form 8606 line 14");
  });
}

/* A rental's or a K-1's held-back loss and depreciation, once its activity is found again this year. */
function activities(pairs: readonly SourcePair[], splitYear: boolean): Change[] {
  return pairs.flatMap(({ slug, last, now }) => {
    if (!now) return [];
    const { passiveLoss: held, depreciation = 0, name } = last;
    const lossId = `carry.passive_loss.${slug}`;
    const source = `the 2024 loss held back on ${name}`;
    const out = splitYear ? [] : conflict(lossId, held, now.passiveLoss, source);
    if (held !== undefined && held >= WORTH_ASKING && now.passiveLoss === undefined) {
      const ask =
        `Last year's return held back a loss of $${formatDollars(held)} on ${name}, for a later year, ` +
        "and none is entered for this one. How much was carried to 2025?";
      out.push(change(lossId, held, null, ask));
    }
    if (last.family === "rental" && depreciation >= 500 && now.depreciation === undefined) {
      const ask =
        `Last year's return took $${formatDollars(depreciation)} of depreciation on ${name}, and this ` +
        "one takes none. What is this year's amount?";
      out.push(change(`carry.depreciation.${slug}`, depreciation, null, ask));
    }
    return out;
  });
}

/*
 * California's refund of a tax that last year's Schedule A deducted is income
 * this year. None of it is when the limit on state and local taxes cut the
 * deduction by at least the refund.
 */
function stateRefund(last: LastYear, now: ThisYear): Change[] {
  const { scheduleA, form540, form1040 } = last;
  const refund = sum(form540?.lines.line97) - sum(form540?.lines.line98);
  const deducted = (scheduleA?.line5a ?? 0) > 0 && scheduleA?.electedGeneralSalesTax !== true;
  if (refund < WORTH_ASKING || !deducted || form1040?.itemized === false) return [];
  if (sum(scheduleA?.line5d) - refund >= sum(scheduleA?.line5e)) return [];
  const forms = getGovernmentPaymentsFacts(now.scenario.facts);
  if (forms.some(({ box2 }) => box2 !== undefined)) return [];
  const ask =
    `Last year's California return shows a refund of $${formatDollars(refund)}, and you deducted that ` +
    "tax. Part of it may be income now. Did a Form 1099-G come from California?";
  return [change("carry.state_refund", refund, null, ask)];
}

/* splitYear: a stated share differs from a joint amount, and household.ts asks about those. */
export const compareCarryovers = (
  last: LastYear,
  now: ThisYear,
  pairs: readonly SourcePair[],
  splitYear: boolean,
): Change[] => [
  ...(splitYear ? [] : [...statedAgainstTheReturn(now), ...iraBasis(now)]),
  ...activities(pairs, splitYear),
  ...(splitYear ? [] : stateRefund(last, now)),
];
