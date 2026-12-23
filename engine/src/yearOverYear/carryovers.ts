/* What last year's return carries into this one, held against what the taxpayer stated. */

import {
  getGovernmentPaymentsFacts,
  PRIOR_YEAR_RETURN_KEYS,
  readTraditionalIraFact,
  type PriorYearForm8606ReturnFactValue,
} from "../facts/index.js";
import { sum } from "../money.js";
import { amountOf, nameOfAmount, resolvePriorYearFacts } from "../worksheets/priorYear/index.js";
import type { SourcePair } from "./sources.js";
import { changeOf, dollars, type Change } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

/* A smaller difference is rounding, or not worth a question. */
const WORTH_ASKING = 100;

/* Two stated amounts: no later document changes that they differ, and one question holds them all. */
function conflict(id: string, name: string, onReturn: unknown, stated: unknown): Change[] {
  const [prior, current] = [amountOf(onReturn), amountOf(stated)];
  if (prior === undefined || current === undefined) return [];
  if (Math.abs(prior - current) < WORTH_ASKING) return [];
  const ask = `${name} (${dollars(prior)} on the return, ${dollars(current)} from you)`;
  return [changeOf(id, ask, { prior, current, when: "now", group: "carryovers" })];
}

/*
 * A stated fact beats the one last year's return gives, so a mistaken "no" drops
 * a carryover without a word. Every amount the return derives is checked: the
 * derivation is run on last year's return alone, so there is no list to keep.
 * This filer's share of a joint amount is checked only when it is more than the whole.
 */
function statedAgainstTheReturn({ scenario, fact }: ThisYear): Change[] {
  const lastOnly = scenario.facts.filter(({ key }) => key.startsWith("prior_year_return."));
  const { derived, unstated } = resolvePriorYearFacts(lastOnly, scenario.filingInfo);
  const tooLarge = unstated.filter(
    ({ key, value }) => (amountOf(fact(key)) ?? 0) > (amountOf(value) ?? 0),
  );
  return [...derived, ...tooLarge].flatMap((amount) =>
    conflict(`carry.${amount.key}`, nameOfAmount(amount), amount.value, fact(amount.key)),
  );
}

/* IRA money that was taxed already. With too little of it on this return, it is taxed twice. */
function iraBasis({ scenario, fact }: ThisYear): Change[] {
  const factByKey = new Map(scenario.facts.map((row) => [row.key, row.value]));
  const { form8606Taxpayer, form8606Spouse } = PRIOR_YEAR_RETURN_KEYS;
  return (["taxpayer", "spouse"] as const).flatMap((owner) => {
    const last = fact(owner === "taxpayer" ? form8606Taxpayer : form8606Spouse) as
      PriorYearForm8606ReturnFactValue | undefined;
    const stated = readTraditionalIraFact(factByKey, owner)?.basisPriorYears;
    const name = "IRA contributions that were taxed already";
    return conflict(`carry.ira_basis.${owner}`, name, last?.line14, stated);
  });
}

/*
 * A rental's or a K-1's held-back loss and depreciation, once its activity is found
 * again this year. A slug is one of its family only: a rental and a K-1 can share it.
 */
function activities({ slug, last, now }: SourcePair, year: number, isSplitYear: boolean): Change[] {
  if (!now) return [];
  const { family, passiveLoss: held = 0, depreciation = 0, name } = last;
  const lossId = `carry.passive_loss.${family}.${slug}`;
  const changes = isSplitYear
    ? []
    : conflict(lossId, `the loss held back on ${name}`, last.passiveLoss, now.passiveLoss);
  if (held >= WORTH_ASKING && now.passiveLoss === undefined) {
    const ask =
      `Your ${year} return held back a loss of ${dollars(held)} on ${name} for a later year, and ` +
      "none is entered here. " +
      (isSplitYear
        ? `How much of it is yours to carry into ${year + 1}?`
        : `Is ${dollars(held)} still the amount to carry into ${year + 1}?`);
    changes.push(changeOf(lossId, ask, { prior: held }));
  }
  if (family === "rental" && depreciation >= 500 && now.depreciation === undefined) {
    const ask =
      `Your ${year} return took ${dollars(depreciation)} of depreciation on ${name}, and this one ` +
      "takes none. Do you have the depreciation schedule for it?";
    changes.push(changeOf(`carry.depreciation.${family}.${slug}`, ask, { prior: depreciation }));
  }
  return changes;
}

/*
 * California's refund of a tax that last year's Schedule A deducted is income
 * this year, the part put toward this year's tax included: "the amount applied is
 * treated as received in 2025" (irs-1040-inst-2025::sec::additional-income::b01).
 * It is income whether or not California sent a Form 1099-G, so the money is asked
 * about, not the form. None of it is income when the limit on state and local taxes
 * cut the deduction by at least the refund.
 */
function stateRefund(
  { scheduleA, form540, form1040, year }: LastYear,
  now: ThisYear,
  isSplitYear: boolean,
): Change[] {
  const refund = sum(form540.line97);
  const isDeducted = (scheduleA.line5a ?? 0) > 0 && scheduleA.electedGeneralSalesTax !== true;
  if (refund < WORTH_ASKING || !isDeducted || form1040.itemized === false) return [];
  if (sum(scheduleA.line5d) - refund >= sum(scheduleA.line5e)) return [];
  const forms = getGovernmentPaymentsFacts(now.scenario.facts);
  if (forms.some(({ box2 }) => box2 !== undefined)) return [];
  const ask =
    `Your ${year} California return shows a refund of ${dollars(refund)} of tax that you deducted. ` +
    `${isSplitYear ? "How much of it did you get" : "Did you get it"} in ${year + 1}, or have put ` +
    `toward your ${year + 1} tax? Part of it may be income, with or without a Form 1099-G.`;
  return [changeOf("carry.state_refund", ask, { prior: refund })];
}

/* isSplitYear: what a joint return says of one spouse or of both is not this filer's. */
export function compareCarryovers(
  last: LastYear,
  now: ThisYear,
  pairs: readonly SourcePair[],
  isSplitYear: boolean,
): Change[] {
  return [
    ...statedAgainstTheReturn(now),
    ...pairs.flatMap((pair) => activities(pair, last.year, isSplitYear)),
    ...stateRefund(last, now, isSplitYear),
    ...(isSplitYear ? [] : iraBasis(now)),
  ];
}
