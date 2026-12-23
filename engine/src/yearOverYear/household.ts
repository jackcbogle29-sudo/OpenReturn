/* Changes in the household: who is on the return, where they live, and what they own. */

import {
  getDependentFacts,
  getMarketplaceCoverageFacts,
  isRealEstateSaleFactKey,
  JOINT_SPLIT_ITEM_ID,
  makeYearOverYearAnswerKey,
  MORTGAGE_KEYS,
  type YearOverYearAnswerFactValue,
} from "../facts/index.js";
import { sum } from "../money.js";
import { amountInWords, amountOf, resolvePriorYearFacts } from "../worksheets/priorYear/index.js";
import { yearOverYearSlug } from "./payerNames.js";
import { changeOf, dollars, listed, RANK, type Change } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

/* The change that a return of somebody else is one. */
const ANOTHER_PERSON = "household.another_person";

/* A joint return's amounts with no share stated for this filer. The return waits for them, so this comes first. */
export function jointSplit({ scenario: { facts, filing, filingInfo } }: ThisYear): Change[] {
  const answerKey = makeYearOverYearAnswerKey(JOINT_SPLIT_ITEM_ID);
  const unanswered = facts.filter(({ key }) => key !== answerKey);
  const { toDivide } = resolvePriorYearFacts(unanswered, filingInfo);
  if (toDivide.length === 0) return [];
  const amounts = listed(toDivide.map(amountInWords));
  const isOne = toDivide.length === 1;
  const ask =
    `Your ${filing.taxYear - 1} return was joint and this one is not, so only your own part of ` +
    `${isOne ? "this amount" : "each of these amounts"} belongs here: ${amounts}. ` +
    `How much of ${isOne ? "it" : "each"} is yours? "Not sure" is a fine answer.`;
  const prior = sum(...toDivide.map(({ value }) => amountOf(value)));
  return [changeOf(JOINT_SPLIT_ITEM_ID, ask, { prior, when: "now", rank: RANK.first })];
}

/* The first name, and the last four digits of the number: a copy can mask the rest, and Kate can be Katherine. */
function marksOf({ firstName, ssn }: { firstName?: string; ssn?: string }): string[] {
  const name = (firstName ?? "").trim().toLowerCase().split(/[\s-]/)[0]!;
  const digits = (ssn ?? "").replace(/\D/g, "").slice(-4);
  return [name, ...(digits.length === 4 ? [digits] : [])];
}

/*
 * Nobody on last year's return is on this one, by name or by number: the wrong
 * file, unless the taxpayer said that it is theirs. A joint return can list
 * either spouse first, and a page can mask a number: then nothing is decided.
 */
export function anotherPersons({ form1040, year }: LastYear, now: ThisYear): Change | undefined {
  const answer = now.fact(makeYearOverYearAnswerKey(ANOTHER_PERSON)) as
    YearOverYearAnswerFactValue | undefined;
  const { filingInfo } = now.scenario;
  const last = [form1040.taxpayer, form1040.spouse].filter((person) => person !== undefined);
  const filers = [
    { firstName: filingInfo.taxpayerFirstName, ssn: filingInfo.taxpayerSSN },
    { firstName: filingInfo.spouseFirstName, ssn: filingInfo.spouseSSN },
  ];
  const marks = filers.filter(({ firstName }) => firstName).flatMap(marksOf);
  const isOther = (person: { firstName?: string; ssn?: string }) => {
    const [name, number] = marksOf(person);
    return name && number && !marks.includes(name) && !marks.includes(number);
  };
  if (answer?.outcome === "expected" || marks.length < 2 || !last[0] || !last.every(isOther)) {
    return undefined;
  }
  const name = [last[0].firstName, last[0].lastName].filter(Boolean).join(" ");
  const ask =
    `The ${year} return on file is for ${name}: neither the name nor the number is yours. ` +
    "Is it the right file?";
  return changeOf(ANOTHER_PERSON, ask, { when: "now", rank: RANK.first });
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

const isCalifornia = (state: string): boolean => /^CA(LIFORNIA)?$/.test(state);

/*
 * Last year's return was filed early this year, so its address was still the
 * home then. A move into or out of California makes a part-year return.
 */
function moved(last: LastYear, now: ThisYear): Change[] {
  const { homeAddressState, caResidencyStatus } = now.scenario.filingInfo;
  const [from = "", to = ""] = [last.form1040.address?.state, homeAddressState].map((state) =>
    state?.trim().toUpperCase(),
  );
  const [year, id, rest] = [last.year + 1, "household.state", { when: "now" } as const];
  if (from && !isCalifornia(from) && caResidencyStatus === "full_year") {
    const ask =
      `Your ${last.year} return gives a home in ${from}, and this one counts you as a California ` +
      `resident for all of ${year}. When did you move to California?`;
    return [changeOf(id, ask, rest)];
  }
  const isSettled = !caResidencyStatus || caResidencyStatus === "part_year";
  if (isCalifornia(from) && to && !isCalifornia(to) && !isSettled) {
    const ask =
      `Your ${last.year} return gives a home in California, and this one gives one in ${to}. When ` +
      `did you leave California? It taxes the part of ${year} that you lived there.`;
    return [changeOf(id, ask, rest)];
  }
  return [];
}

/* The credit comes with Form 8962, and a repaid advance leaves only that form's name. */
function marketplaceInsurance(last: LastYear, now: ThisYear): Change[] {
  const hadIt =
    sum(last.schedule3.line9) > 0 ||
    last.recurring.formsPresent?.some((form) => /\b8962\b/.test(form));
  if (!hadIt || getMarketplaceCoverageFacts(now.scenario.facts).length > 0) return [];
  const ask =
    `Your ${last.year} return had health insurance from the Marketplace, such as Covered ` +
    `California. Did anyone on this return have it in ${last.year + 1}? If so, the Form 1095-A is ` +
    "needed: the IRS can reject a return without it.";
  return [changeOf("household.marketplace", ask, { rank: RANK.form })];
}

function homeGone(last: LastYear, now: ThisYear, isRead: boolean): Change[] {
  const prior = sum(last.scheduleA.line8a, last.scheduleA.line5b);
  const paid = [MORTGAGE_KEYS.interestForm1098, "state_local_tax.real_estate"].map(now.amount);
  const isSold = now.scenario.facts.some(({ key }) => isRealEstateSaleFactKey(key));
  if (prior < 500 || isSold || paid.some((amount) => amount !== 0)) return [];
  const ask =
    `You paid ${isRead ? `${dollars(prior)} of ` : ""}mortgage interest and property tax in ${last.year} and none in ` +
    `${last.year + 1}. Did you sell the home?`;
  return [changeOf("household.home", ask, { prior, current: 0 })];
}

/* isRead: last year's lines add up, so an amount of it is told. */
export function compareHousehold(last: LastYear, now: ThisYear, isRead: boolean): Change[] {
  const { facts, filingInfo } = now.scenario;
  const { hasHouseholdEmployee, hasForeignAccounts } = last.recurring;
  const changes = [
    ...jointSplit(now),
    ...moved(last, now),
    ...marketplaceInsurance(last, now),
    ...dependentsGone(last, now),
    ...homeGone(last, now, isRead),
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
    changes.push(changeOf("household.foreign_accounts", ask, { rank: RANK.abroad }));
  }
  return changes;
}
