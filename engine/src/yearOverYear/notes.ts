/* Changes that the law or a fact on file explains: shown, never asked. */

import { ageAtYearEnd, getDependentFacts } from "../facts/index.js";
import { roundToPlaces, sum } from "../money.js";
import { yearOverYearSlug } from "./payerNames.js";
import { dollars, type Note } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

function deductionMethod({ form1040, lines, year }: LastYear, now: ThisYear): Note[] {
  const itemizes = now.scenario.filingInfo.useItemizedDeductions === true;
  if (form1040.itemized === undefined || form1040.itemized === itemizes) return [];
  const [was, is] = [dollars(lines.line12), dollars(now.line("form-1040.line.12e"))];
  const text = itemizes
    ? `You itemize ${is} for ${year + 1}, after the standard deduction of ${was} for ${year}. The limit on state and local taxes rose from $10,000 to $40,000 (less above $500,000 of income).`
    : `You take the standard deduction of ${is} for ${year + 1}, which rose, after itemizing ${was} for ${year}.`;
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
      text: `${firstName} turned 17 in ${year + 1}: the child tax credit becomes the $500 credit for other dependents.`,
    }));
}

/* A smaller change needs no explanation. */
const RESULT_CHANGE = 1000;

/* The parts of a result, which add up to it: what was paid and credited, less the tax. */
function result({ lines, year }: LastYear, now: ThisYear): Note[] {
  const line = (id: string) => sum(now.line(`form-1040.line.${id}`));
  const credits = sum(lines.line27, lines.line28, lines.line29, lines.line31);
  const parts: Array<[name: string, before: number, after: number]> = [
    ["tax", -sum(lines.line24), -line("24")],
    ["tax withheld", sum(lines.line25d), line("25d")],
    ["estimated payments", sum(lines.line26), line("26")],
    ["refundable credits and other payments", credits, line("32")],
  ];
  const before = sum(...parts.map(([, was]) => was));
  const after = sum(...parts.map(([, , is]) => is));
  if (Math.abs(after - before) < RESULT_CHANGE) return [];
  const named = (amount: number) =>
    `${amount < 0 ? "owed" : "refund"} ${dollars(Math.abs(amount))}`;
  const effects = parts
    .filter(([, was, is]) => was !== is)
    .map(([name, was, is]) => `${name} ${is > was ? "+" : ""}${dollars(is - was)}`);
  const rate = (tax: number | undefined, income: number | undefined) =>
    income ? `${roundToPlaces((100 * sum(tax)) / income, 1)}%` : "none";
  const text =
    `Federal result: ${named(before)} for ${year}, ${named(after)} for ${year + 1}. What moved it: ` +
    `${effects.join(", ")}. Total tax was ${rate(lines.line24, lines.line11)} of income in ${year}, ` +
    `${rate(line("24"), line("11a"))} in ${year + 1}.`;
  return [{ id: "note.result", text }];
}

/* useLines: last year's amounts can be compared with this year's. */
export const explainedChanges = (last: LastYear, now: ThisYear, useLines: boolean): Note[] => [
  ...(useLines ? deductionMethod(last, now) : []),
  ...turned17(last, now),
  ...(useLines ? result(last, now) : []),
];
