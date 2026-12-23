/* Changes that the law or a fact on file explains: shown, never asked. */

import { ageAtYearEnd, getDependentFacts } from "../facts/index.js";
import { formatDollars, roundToPlaces, sum } from "../money.js";
import { yearOverYearSlug } from "./payerNames.js";
import type { Note } from "./types.js";
import type { LastYear, ThisYear } from "./views.js";

const dollars = (amount: number | undefined): string => `$${formatDollars(amount ?? 0)}`;

function deductionMethod(last: LastYear, now: ThisYear): Note[] {
  const before = last.form1040?.itemized;
  const after = now.scenario.filingInfo.useItemizedDeductions === true;
  if (before === undefined || before === after) return [];
  const [was, is] = [dollars(last.form1040?.lines.line12), dollars(now.line("form-1040.line.12e"))];
  const text = after
    ? `You itemize ${is} this year; last year you took the standard deduction of ${was}. The limit on state and local taxes rose from $10,000 to $40,000 (less above $500,000 of income).`
    : `You take the standard deduction of ${is} this year, which rose for ${last.year + 1}; last year you itemized ${was}.`;
  return [{ id: "note.deduction_method", text }];
}

const CREDIT_ENDS_AT = 17;

function turned17(last: LastYear, now: ThisYear): Note[] {
  const creditLastYear = (last.form1040?.dependents ?? [])
    .filter(({ childTaxCredit }) => childTaxCredit !== false)
    .map(({ firstName }) => firstName?.trim().toLowerCase());
  return getDependentFacts(now.scenario.facts)
    .map(({ dependent }) => dependent)
    .filter(
      ({ firstName, dob }) =>
        ageAtYearEnd(dob, last.year + 1) === CREDIT_ENDS_AT &&
        creditLastYear.includes(firstName.trim().toLowerCase()),
    )
    .map(({ firstName, lastName }) => ({
      id: `note.child_turned_17.${yearOverYearSlug("person", `${firstName} ${lastName}`)}`,
      text: `${firstName} turned 17 in ${last.year + 1}: the child tax credit becomes the $500 credit for other dependents.`,
    }));
}

/* A smaller change needs no explanation. */
const RESULT_CHANGE = 1000;

/* The parts of a result, which add up to it: what was paid and credited, less the tax. */
function result(last: LastYear, now: ThisYear): Note[] {
  const lines = last.form1040?.lines;
  if (!lines) return [];
  const parts: Array<[string, number, number]> = [
    ["tax", -sum(lines.line24), -sum(now.line("form-1040.line.24"))],
    ["tax withheld", sum(lines.line25d), sum(now.line("form-1040.line.25d"))],
    ["estimated payments", sum(lines.line26), sum(now.line("form-1040.line.26"))],
    [
      "refundable credits and other payments",
      sum(lines.line27, lines.line28, lines.line29, lines.line31),
      sum(now.line("form-1040.line.32")),
    ],
  ];
  const [before, after] = [1, 2].map((year) => sum(...parts.map((part) => part[year])));
  if (Math.abs(after! - before!) < RESULT_CHANGE) return [];
  const named = (amount: number) =>
    `${amount < 0 ? "owed" : "refund"} ${dollars(Math.abs(amount))}`;
  const effects = parts
    .map(([name, was, is]) => [name, is - was] as const)
    .filter(([, effect]) => effect !== 0)
    .map(([name, effect]) => `${name} ${effect < 0 ? "-" : "+"}${dollars(Math.abs(effect))}`);
  const rate = (tax: number | undefined, income: number | undefined) =>
    income ? `${roundToPlaces((100 * sum(tax)) / income, 1)}%` : "none";
  const rates =
    `${rate(lines.line24, lines.line11)} of income in ${last.year}, ` +
    `${rate(now.line("form-1040.line.24"), now.line("form-1040.line.11a"))} in ${last.year + 1}`;
  const text = `Federal result: ${named(before!)} last year, ${named(after!)} this year. What moved it: ${effects.join(", ")}. Total tax was ${rates}.`;
  return [{ id: "note.result", text }];
}

/* lines: last year's amounts can be compared with this year's. */
export const explainedChanges = (last: LastYear, now: ThisYear, lines: boolean): Note[] => [
  ...(lines ? deductionMethod(last, now) : []),
  ...turned17(last, now),
  ...(lines ? result(last, now) : []),
];
