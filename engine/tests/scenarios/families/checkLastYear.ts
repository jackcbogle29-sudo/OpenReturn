/*
 * Whether the typed lines of a family's 2024 return add up and equal its 2024
 * documents. It works out no tax: line 16 and the credits are the author's.
 */

import { bornBeforeJan2Of } from "../../../src/birthDate.js";
import { roundDollars, sum } from "../../../src/money.js";
import type { FilingStatus } from "../../../src/values.js";
import type { PrintedW2 } from "../documents/printedW2.js";
import type { Family, LastYearReturn } from "./family.js";
import { familyDocuments, inYear, TAX_YEARS, type FamilyDocument } from "./familyDocuments.js";
import type { DocumentLine, OnReturn, PayerList } from "./formTypeSpec.js";
import { medicareTax } from "./pay.js";

/* 2024: Form 1040 line 12, and its chart for people born before January 2, 1960; Form 540 line 18. */
const JOINT = { federal: 29_200, over65: 1550, california: 11_080 };
const STANDARD: Record<FilingStatus, typeof JOINT> = {
  single: { federal: 14_600, over65: 1950, california: 5540 },
  married_filing_separately: { federal: 14_600, over65: 1550, california: 5540 },
  head_of_household: { federal: 21_900, over65: 1950, california: 11_080 },
  married_filing_jointly: JOINT,
  qualifying_surviving_spouse: JOINT,
};
const MOST_CAPITAL_LOSS = 3000;
const MOST_BENEFITS_TAXED = 0.85;
const MEDICARE = 0.0145;

/* The lines that add up documents, and where each amount is on the documents. */
const FROM_DOCUMENTS: Array<
  [line: keyof LastYearReturn["form1040"], from: PayerList | DocumentLine]
> = [
  ["line1z", "w2Employers"],
  ["line2a", "line2a"],
  ["line2b", "interestPayers"],
  ["line3a", "line3a"],
  ["line3b", "dividendPayers"],
  ["line4b", "line4b"],
  ["line5b", "line5b"],
  ["line6a", "line6a"],
  ["line25d", "line25d"],
];

/* Lines and documents are rounded apart, so a sum may be a dollar off. */
const CLOSE = 1.01;

/* One form's typed lines. Each check adds a sentence to `problems` when a line is wrong. */
function typedLines(form: string, typed: object | undefined, problems: string[]) {
  const lines: Record<string, unknown> = { ...typed };
  for (const [line, amount] of Object.entries(lines)) {
    if (amount === 0) problems.push(`2024 ${form} ${line} is 0: leave a blank line out`);
    if (typeof amount === "number" && !Number.isInteger(amount)) {
      problems.push(`2024 ${form} ${line} is not in whole dollars`);
    }
  }
  /* add("1z", "2b") is the sum of the two lines. A blank line is 0. */
  const add = (...names: string[]): number => sum(...names.map((name) => lines[`line${name}`]));
  return {
    add,
    is(name: string, wanted: number, why: string) {
      if (Math.abs(add(name) - wanted) <= CLOSE) return;
      const found = `2024 ${form} line ${name} is ${add(name)}`;
      problems.push(`${found}, but ${why} is ${roundDollars(wanted)}`);
    },
    /* The facts have no place for some lines, so the typed parts may be less than their total. */
    holds(name: string, ...parts: string[]) {
      if (add(...parts) <= add(name) + CLOSE) return;
      problems.push(`2024 ${form} line ${name} is less than the sum of its lines`);
    },
  };
}

type Forms = Record<
  "f1040" | "s1" | "s2" | "s3" | "sA" | "sD" | "f540",
  ReturnType<typeof typedLines>
>;

function checkForm1040({ f1040, s1, s2, s3 }: Forms, documents: FamilyDocument[]) {
  f1040.is("8", s1.add("10"), "Schedule 1 line 10");
  f1040.is("9", f1040.add("1z", "2b", "3b", "4b", "5b", "6b", "7", "8"), "the sum of the income");
  f1040.is("10", s1.add("26"), "Schedule 1 line 26");
  f1040.is("11", f1040.add("9") - f1040.add("10"), "line 9 less line 10");
  const taxable = f1040.add("11") - f1040.add("12", "13");
  f1040.is("15", Math.max(0, taxable), "line 11 less lines 12 and 13");
  f1040.is("20", s3.add("8"), "Schedule 3 line 8");
  /* A premium credit paid back is in the tax too, and the facts have no line for it. */
  if (!documents.some(({ form }) => form === "1095-a")) {
    const tax = f1040.add("16") + s2.add("2") - f1040.add("19", "20");
    f1040.is("22", Math.max(0, tax), "the tax less lines 19 and 20");
  }
  f1040.is("23", s2.add("21"), "Schedule 2 line 21");
  f1040.is("24", f1040.add("22", "23"), "line 22 plus line 23");
  f1040.is("31", s3.add("15"), "Schedule 3 line 15");
  const over = f1040.add("25d", "26", "27", "28", "29", "31") - f1040.add("24");
  f1040.is("34", Math.max(0, over), "what was paid over line 24");
  f1040.is("37", Math.max(0, -over), "what is owed");
  f1040.holds("34", "36");
}

function checkSchedules({ s1, s2, s3 }: Forms) {
  s1.holds("10", "1", "2a", "3", "4", "5", "6", "7", "8z");
  s1.holds("26", "13", "15", "16", "17", "19a", "20", "21");
  s2.holds("21", "4", "8", "9", "11", "12");
  s3.holds("8", "1", "2", "3");
  s3.holds("15", "9", "10", "11");
}

function checkDeduction({ f1040, sA }: Forms, family: Family) {
  const status = inYear(family.filingStatus, "lastYear");
  if (family.lastYear.scheduleA) {
    const cap = status === "married_filing_separately" ? 5000 : 10_000;
    sA.is("5d", sA.add("5a", "5b", "5c"), "the sum of the taxes");
    sA.is("5e", Math.min(cap, sA.add("5d")), "line 5d up to the limit");
    sA.is("14", sA.add("11", "12", "13"), "the sum of the gifts");
    sA.holds("17", "4", "5e", "8a", "9", "14");
    f1040.is("12", sA.add("17"), "Schedule A line 17");
    return;
  }
  const joint = status === "married_filing_jointly" ? family.spouse : undefined;
  const over65 = [family.taxpayer, joint].filter(
    (person) => person && bornBeforeJan2Of(person.dob, TAX_YEARS.lastYear - 64),
  );
  const standard = STANDARD[status];
  const amount = standard.federal + over65.length * standard.over65;
  f1040.is("12", amount, "the standard deduction");
}

function checkGains({ f1040, sD }: Forms, { lastYear }: Family, problems: string[]) {
  if (!lastYear.scheduleD) return;
  const gain = sD.add("7", "15");
  sD.is("16", gain, "line 7 plus line 15");
  f1040.is("7", gain < 0 ? sD.add("21") : gain, "the gain, or the loss allowed on line 21");
  if (gain < 0 && sD.add("21") !== Math.max(gain, -MOST_CAPITAL_LOSS)) {
    problems.push("2024 Schedule D line 21 is not the loss, up to $3,000");
  }
}

/* Form 8959 line 24: what employers withheld of the extra Medicare tax. It is in line 25d. */
function extraMedicareWithheld(documents: FamilyDocument[]): number {
  const w2s = documents.filter(({ form }) => form === "w-2").map(({ value }) => value as PrintedW2);
  const isWithheld = w2s.some(({ box5 = 0 }) => medicareTax(box5) - box5 * MEDICARE > 1);
  if (!isWithheld) return 0;
  return sum(...w2s.map(({ box5 = 0, box6 = 0 }) => box6 - box5 * MEDICARE));
}

function checkSources({ f1040, f540 }: Forms, family: Family, documents: FamilyDocument[]) {
  const noDocument: Partial<Record<string, { amount: number }>> = family.lastYear.noDocument ?? {};
  const total = (line: string, from: keyof OnReturn) =>
    sum(...documents.map(({ onReturn }) => onReturn[from]), noDocument[line]?.amount);
  for (const [line, from] of FROM_DOCUMENTS) {
    const extra = line === "line25d" ? extraMedicareWithheld(documents) : 0;
    f1040.is(line.slice(4), total(line, from) + extra, "the sum of the documents");
  }
  if (family.lastYear.form540) {
    f540.is("71", total("caLine71", "caLine71"), "the California tax on the documents");
  }
}

function checkForm540({ f1040, f540 }: Forms, family: Family) {
  const { form540, scheduleA } = family.lastYear;
  if (!form540) return;
  f540.is("64", f540.add("48", "61", "62", "63"), "the sum of the taxes");
  if (!scheduleA) {
    const { california } = STANDARD[inYear(family.filingStatus, "lastYear")];
    const taxable = Math.max(0, f540.add("17") - california);
    f540.is("19", taxable, "line 17 less the standard deduction");
  }
  /* The facts have no line for California's estimated payments. Without federal ones there are none. */
  if (f1040.add("26") > 0) return;
  const over = f540.add("71", "73") - f540.add("64");
  f540.is("97", Math.max(0, over), "what was paid over line 64");
  f540.is("100", Math.max(0, -over), "what is owed");
}

/** What is wrong with the 2024 return: a sentence for each problem, none when it is right. */
export function lastYearProblems(family: Family): string[] {
  const problems: string[] = [];
  const { lastYear } = family;
  const typed = (form: string, lines: object | undefined) => typedLines(form, lines, problems);
  const forms: Forms = {
    f1040: typed("Form 1040", lastYear.form1040),
    s1: typed("Schedule 1", lastYear.schedule1),
    s2: typed("Schedule 2", lastYear.schedule2),
    s3: typed("Schedule 3", lastYear.schedule3),
    sA: typed("Schedule A", lastYear.scheduleA),
    sD: typed("Schedule D", lastYear.scheduleD),
    f540: typed("Form 540", lastYear.form540),
  };
  const documents = familyDocuments(family, "lastYear");
  checkForm1040(forms, documents);
  checkSchedules(forms);
  checkDeduction(forms, family);
  checkGains(forms, family, problems);
  checkSources(forms, family, documents);
  checkForm540(forms, family);
  if (forms.f1040.add("6b") > forms.f1040.add("6a") * MOST_BENEFITS_TAXED + CLOSE) {
    problems.push("2024 Form 1040 line 6b is more than 85% of line 6a");
  }
  return problems;
}
