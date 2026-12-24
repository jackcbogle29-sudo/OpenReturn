/* Changes that the law or a fact on file explains: shown, never asked. */

import {
  ageAtYearEnd,
  COMMUNITY_PROPERTY_KEYS,
  getCommunityPropertyItemFacts,
  getDependentFacts,
  SPOUSE_KEYS,
} from "../facts/index.js";
import { COMMUNITY_PROPERTY_STATES } from "../federal/8958/lines.js";
import { roundToPlaces, sum } from "../money.js";
import { dividesPayments } from "../worksheets/priorYear/index.js";
import { isCalifornia } from "./household.js";
import { yearOverYearSlug } from "./payerNames.js";
import { dollars, type Note } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

function deductionMethod({ form1040, lines, year }: LastYear, now: ThisYear): Note[] {
  const { useItemizedDeductions, filingStatus } = now.scenario.filingInfo;
  const itemizes = useItemizedDeductions === true;
  if (form1040.itemized === undefined || form1040.itemized === itemizes) return [];
  const [was, is] = [dollars(lines.line12), dollars(now.line("form-1040.line.12e"))];
  const limits =
    filingStatus === "married_filing_separately"
      ? "from $5,000 to $20,000 (less above $250,000 of income)"
      : "from $10,000 to $40,000 (less above $500,000 of income)";
  const text = itemizes
    ? `You took the standard deduction of ${was} for ${year} and itemize ${is} for ${year + 1}. The limit on state and local taxes rose ${limits}.`
    : `You itemized ${was} for ${year} and take the standard deduction for ${year + 1}, which rose to ${is}.`;
  return [{ id: "note.deduction_method", text }];
}

const CREDIT_ENDS_AT = 17;

function turned17({ form1040, year }: LastYear, now: ThisYear): Note[] {
  const creditLastYear = (form1040.dependents ?? [])
    .filter(({ childTaxCredit }) => childTaxCredit !== false)
    .map(({ firstName }) => firstName?.trim().toLowerCase());
  return getDependentFacts(now.scenario.facts)
    .map(({ dependent }) => dependent)
    .filter(
      ({ firstName, dob }) =>
        ageAtYearEnd(dob, year + 1) === CREDIT_ENDS_AT &&
        creditLastYear.includes(firstName.trim().toLowerCase()),
    )
    .map(({ firstName, lastName }) => ({
      id: `note.child_turned_17.${yearOverYearSlug("person", `${firstName} ${lastName}`)}`,
      /* What may be: a high income takes both credits. */
      text:
        `${firstName} turned 17 in ${year + 1}. The child tax credit ends at that age, and a credit of ` +
        "up to $500 for other dependents can take its place. A high income lowers both.",
    }));
}

/*
 * "Each spouse ... is taxed on half the community income for the part of the year before
 * the community ends" (irs-pub-555-2025::sec::end-of-the-community::b03). No fact holds
 * that day: Form 8958 takes each item with its community part figured already, so this is
 * for the CPA and not a question. Spouses who lived apart all year report their own pay
 * (irs-pub-555-2025::sec::community-property-laws::b04).
 */
function communityEnded(
  last: LastYear,
  { scenario: { facts }, state: home, fact }: ThisYear,
): Note[] {
  const state = last.state || home;
  const inCalifornia = isCalifornia(state);
  const isKnown =
    getCommunityPropertyItemFacts(facts).length > 0 ||
    [COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules, SPOUSE_KEYS.livedApartAllYear].some(
      (key) => fact(key) === true,
    );
  if (!dividesPayments(last.filers) || isKnown) return [];
  if (!inCalifornia && !COMMUNITY_PROPERTY_STATES.has(state)) return [];
  const [where, ends] = inCalifornia
    ? ["California", "on the day the two separated for good"]
    : [state, "when the state's law says, at the latest with the divorce"];
  const text =
    `The ${last.year} return was joint, one of the two is not on this one, and ${where} is a ` +
    `community property state: each is taxed on half of what both earned until the community ended ` +
    `(Form 8958). It ends ${ends}. That day is not on file, so ask for it: one before ` +
    `${last.year + 1} changes little here.`;
  return [{ id: "note.community_property", text }];
}

/* A smaller change needs no explanation. */
const RESULT_CHANGE = 1000;

/* The result of both years, and the parts that moved it. They add up: what was paid and credited, less the tax. */
function result({ lines, year }: LastYear, now: ThisYear): Note[] {
  const line = (id: string) => sum(now.line(`form-1040.line.${id}`));
  const credits = sum(lines.line27, lines.line28, lines.line29, lines.line31);
  const [tax, newTax] = [sum(lines.line24), line("24")];
  const paid: Array<[name: string, was: number, is: number]> = [
    ["tax withheld", sum(lines.line25d), line("25d")],
    ["estimated payments", sum(lines.line26), line("26")],
    ["refundable credits and other payments", credits, line("32")],
  ];
  const before = sum(...paid.map(([, was]) => was)) - tax;
  const after = sum(...paid.map(([, , is]) => is)) - newTax;
  if (Math.abs(after - before) < RESULT_CHANGE) return [];
  /* A payment that was not read: the lines do not give the refund or the amount owed that the page prints. */
  const { line34: refund, line37: owed } = lines;
  const isStated = refund !== undefined || owed !== undefined;
  if (isStated && Math.abs(sum(refund) - sum(owed) - before) >= RESULT_CHANGE) return [];
  const inWords = (amount: number) => {
    if (amount === 0) return "nothing owed";
    return amount < 0 ? `${dollars(-amount)} owed` : `a refund of ${dollars(amount)}`;
  };
  const moved = [["total tax", tax, newTax] as const, ...paid]
    .filter(([, was, is]) => was !== is)
    .map(([name, was, is]) => `${name} ${is > was ? "up" : "down"} ${dollars(Math.abs(is - was))}`);
  const [income, newIncome] = [sum(lines.line11), line("11a")];
  const rate = (ofTax: number, ofIncome: number) =>
    `${roundToPlaces((100 * ofTax) / ofIncome, 1)}%`;
  const rates =
    income > 0 && newIncome > 0
      ? ` Total tax was ${rate(tax, income)} of income in ${year}, ${rate(newTax, newIncome)} in ${year + 1}.`
      : "";
  const text =
    `Federal result: ${inWords(before)} for ${year}, ${inWords(after)} for ${year + 1}. ` +
    `What moved it: ${moved.join(", ")}.${rates}`;
  return [{ id: "note.result", text }];
}

/* useLines: last year's amounts can be compared with this year's. */
export function explainedChanges(last: LastYear, now: ThisYear, useLines: boolean): Note[] {
  const text =
    `Your ${last.year} return was joint and one of the two people on it is not on this one, so an ` +
    "amount that is only lower is not asked about." +
    (last.filers === "widowed"
      ? ` Nor is a job of ${last.year}: it may have been your late spouse's.`
      : "");
  return [
    ...(last.isSplit ? [{ id: "note.status", text }] : []),
    ...communityEnded(last, now),
    ...(useLines ? deductionMethod(last, now) : []),
    ...turned17(last, now),
    ...(useLines ? result(last, now) : []),
  ];
}
