/* Changes in the household: who is on the return, where they live, and what they own. */

import {
  getDependentFacts,
  isRealEstateSaleFactKey,
  JOINT_SPLIT_ITEM_ID,
  makeYearOverYearAnswerKey,
  MORTGAGE_KEYS,
} from "../facts/index.js";
import { sum } from "../money.js";
import { amountInWords, amountOf, resolvePriorYearFacts } from "../worksheets/priorYear/index.js";
import { yearOverYearSlug } from "./payerNames.js";
import { changeOf, dollars, listed, type Change } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

/* A joint return's amounts with no share stated for this filer. The return waits for them, so this comes first. */
export function jointSplit({ scenario: { facts, filing, filingInfo } }: ThisYear): Change[] {
  const answerKey = makeYearOverYearAnswerKey(JOINT_SPLIT_ITEM_ID);
  const unanswered = facts.filter(({ key }) => key !== answerKey);
  const { toDivide } = resolvePriorYearFacts(unanswered, filingInfo);
  if (toDivide.length === 0) return [];
  const amounts = listed(toDivide.map(amountInWords), toDivide.length);
  const isOne = toDivide.length === 1;
  const ask =
    `Your ${filing.taxYear - 1} return was joint and this one is not, so only your own part of ` +
    `${isOne ? "this amount" : "each of these amounts"} belongs here: ${amounts}. ` +
    `How much of ${isOne ? "it" : "each"} is yours?`;
  const prior = sum(...toDivide.map(({ value }) => amountOf(value)));
  return [changeOf(JOINT_SPLIT_ITEM_ID, ask, { prior, when: "now", stake: Infinity })];
}

/* The first name, and the last four digits of the number: a copy can mask the rest, and Kate can be Katherine. */
function marksOf({ firstName, ssn }: { firstName?: string; ssn?: string }): string[] {
  const name = (firstName ?? "").trim().toLowerCase().split(/[\s-]/)[0]!;
  const digits = (ssn ?? "").replace(/\D/g, "").slice(-4);
  return [name, ...(digits.length === 4 ? [digits] : [])];
}

function dependentsGone(last: LastYear, now: ThisYear): Change[] {
  const here = getDependentFacts(now.scenario.facts).flatMap(({ dependent }) => marksOf(dependent));
  return (last.form1040.dependents ?? [])
    .filter((person) => person.firstName && !marksOf(person).some((mark) => here.includes(mark)))
    .map(({ firstName, lastName }) => {
      const name = [firstName, lastName].filter(Boolean).join(" ");
      const id = `household.dependent.${yearOverYearSlug("person", name)}`;
      return changeOf(id, name, { group: "dependents" });
    });
}

/* Last year's return was filed early this year, so its address was still the home then. */
function movedToCalifornia(last: LastYear, now: ThisYear): Change[] {
  const state = last.form1040.address?.state?.trim().toUpperCase();
  if (!state || /^CA(LIFORNIA)?$/.test(state)) return [];
  if (now.scenario.filingInfo.caResidencyStatus !== "full_year") return [];
  const ask =
    `Your ${last.year} return gives a home in ${state}, and this one counts you as a California ` +
    `resident for all of ${last.year + 1}. When did you move to California?`;
  return [changeOf("household.state", ask, { when: "now" })];
}

function homeGone(last: LastYear, now: ThisYear): Change[] {
  const prior = sum(last.scheduleA.line8a, last.scheduleA.line5b);
  const paid = [MORTGAGE_KEYS.interestForm1098, "state_local_tax.real_estate"].map(now.amount);
  const isSold = now.scenario.facts.some(({ key }) => isRealEstateSaleFactKey(key));
  if (prior < 500 || isSold || paid.some((amount) => amount !== 0)) return [];
  const ask =
    `You paid ${dollars(prior)} of mortgage interest and property tax in ${last.year} and none in ` +
    `${last.year + 1}. Did you sell the home?`;
  return [changeOf("household.home", ask, { prior, current: 0 })];
}

export function compareHousehold(last: LastYear, now: ThisYear): Change[] {
  const { facts, filingInfo } = now.scenario;
  const { hasHouseholdEmployee, hasForeignAccounts } = last.recurring;
  const changes = [
    ...jointSplit(now),
    ...movedToCalifornia(last, now),
    ...dependentsGone(last, now),
    ...homeGone(last, now),
  ];
  if (hasHouseholdEmployee && !facts.some(({ category }) => category === "household_employment")) {
    const ask =
      `You paid a household employee in ${last.year}, such as a nanny or a housekeeper. ` +
      `Did you pay one in ${last.year + 1}?`;
    changes.push(changeOf("household.employee", ask));
  }
  if (hasForeignAccounts && !filingInfo.hasForeignFinancialAccount) {
    const ask =
      `Your ${last.year} return says that you had an account outside the United States, and this ` +
      `one does not. Did you close it before ${last.year + 1}?`;
    changes.push(changeOf("household.foreign_accounts", ask));
  }
  return changes;
}
