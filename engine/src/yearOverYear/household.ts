/* Changes in the household: who is on the return, where they live, and what they own. */

import {
  getDependentFacts,
  isRealEstateSaleFactKey,
  JOINT_SPLIT_ITEM_ID,
  makeYearOverYearAnswerKey,
  MORTGAGE_KEYS,
} from "../facts/index.js";
import { formatDollars, sum } from "../money.js";
import { amountInWords, resolvePriorYearFacts } from "../worksheets/priorYear/index.js";
import { yearOverYearSlug } from "./payerNames.js";
import { TAX_ON_A_DOLLAR, UNKNOWN_STAKE, type Change, type ComparedScenario } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

const change = (id: string, ask: string, rest: Partial<Change> = {}): Change => ({
  id,
  ask,
  prior: null,
  current: null,
  when: "settled",
  stake: UNKNOWN_STAKE,
  ...rest,
});

/* A joint return's amounts with no share stated for this filer, answered or not. */
function jointAmounts({ facts, filingInfo }: ComparedScenario) {
  const answerKey = makeYearOverYearAnswerKey(JOINT_SPLIT_ITEM_ID);
  const unanswered = facts.filter(({ key }) => key !== answerKey);
  return resolvePriorYearFacts(unanswered, filingInfo).toDivide;
}

/* The return waits for these, so this question always comes first. */
export function jointSplit(now: ThisYear): Change[] {
  const amounts = jointAmounts(now.scenario);
  if (amounts.length === 0) return [];
  const total = sum(...amounts.map(({ value }) => value));
  return [
    change(
      JOINT_SPLIT_ITEM_ID,
      "Last year's return was joint and this year's is not. Each of these amounts belongs to one of " +
        `you, or is divided: ${amounts.map(amountInWords).join(", ")}. How much of each is yours?`,
      { prior: total, when: "now", stake: Infinity },
    ),
  ];
}

const firstWord = (name: string | undefined): string =>
  (name ?? "").trim().toLowerCase().split(/[\s-]/)[0]!;

function dependentsGone(last: LastYear, now: ThisYear): Change[] {
  const here = getDependentFacts(now.scenario.facts).map(({ dependent }) =>
    firstWord(dependent.firstName),
  );
  return (last.form1040?.dependents ?? [])
    .filter(({ firstName }) => firstName && !here.includes(firstWord(firstName)))
    .map(({ firstName, lastName }) => {
      const name = [firstName, lastName].filter(Boolean).join(" ");
      const id = `household.dependent.${yearOverYearSlug("person", name)}`;
      return change(id, name, { group: "dependents" });
    });
}

/* Last year's return was filed early this year, so its address was still the home then. */
function movedToCalifornia(last: LastYear, now: ThisYear): Change[] {
  const state = last.form1040?.address?.state?.trim().toUpperCase();
  if (!state || /^CA(LIFORNIA)?$/.test(state)) return [];
  if (now.scenario.filingInfo.caResidencyStatus !== "full_year") return [];
  const ask =
    `Last year's return gives a home in ${state}, and this return says California for all of ` +
    `${last.year + 1}. When did you move? A move during the year makes it a part-year return.`;
  return [change("household.state", ask, { when: "now" })];
}

function homeGone(last: LastYear, now: ThisYear): Change[] {
  const before = sum(last.scheduleA?.line8a, last.scheduleA?.line5b);
  const [interest, tax] = [MORTGAGE_KEYS.interestForm1098, "state_local_tax.real_estate"].map(
    now.amount,
  );
  const sold = now.scenario.facts.some(({ key }) => isRealEstateSaleFactKey(key));
  if (before < 500 || interest !== 0 || tax !== 0 || sold) return [];
  const ask =
    `You paid $${formatDollars(before)} of mortgage interest and property tax last year, and none ` +
    "this year. Did you sell the home? A sale may have to be reported.";
  return [
    change("household.home", ask, { prior: before, current: 0, stake: before * TAX_ON_A_DOLLAR }),
  ];
}

export function compareHousehold(last: LastYear, now: ThisYear): Change[] {
  const { facts, filingInfo } = now.scenario;
  const { hasHouseholdEmployee, hasForeignAccounts } = last.recurring ?? {};
  const employs = facts.some(({ category }) => category === "household_employment");
  return [
    ...jointSplit(now),
    ...movedToCalifornia(last, now),
    ...dependentsGone(last, now),
    ...homeGone(last, now),
    ...(hasHouseholdEmployee && !employs
      ? [
          change(
            "household.employee",
            "You had a household employee last year, such as a nanny or a housekeeper. Did you pay one in 2025?",
          ),
        ]
      : []),
    ...(hasForeignAccounts && !filingInfo.hasForeignFinancialAccount
      ? [
          change(
            "household.foreign_accounts",
            "Last year's return says you had an account outside the United States, and this one does not. Did you close it before 2025?",
          ),
        ]
      : []),
  ];
}
