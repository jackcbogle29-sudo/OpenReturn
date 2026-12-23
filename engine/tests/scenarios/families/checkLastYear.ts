/*
 * Whether the typed lines of a family's 2024 return add up and equal its 2024
 * documents, and whether the tax is the one on the typed income. The credits
 * are the author's.
 */

import { bornBeforeJan2Of } from "../../../src/birthDate.js";
import { roundDollars, sum } from "../../../src/money.js";
import type { FilingStatus } from "../../../src/values.js";
import type { Family } from "./family.js";
import { inYear, TAX_YEARS } from "./familyDocuments.js";
import { documents2024 } from "./lastYearFacts.js";
import { medicareTax } from "./pay.js";
import type { DocumentLine, Documents2024 } from "./return2024Documents.js";
import { californiaTax2024, federalTax2024 } from "./tax2024.js";

/* 2024: Form 1040 line 12, and its chart for people born before January 2, 1960; Form 540 line 18. */
const JOINT = { federal: 29_200, over65: 1550, california: 11_080 };
const STANDARD: Record<FilingStatus, typeof JOINT> = {
  single: { federal: 14_600, over65: 1950, california: 5540 },
  married_filing_separately: { federal: 14_600, over65: 1550, california: 5540 },
  head_of_household: { federal: 21_900, over65: 1950, california: 11_080 },
  married_filing_jointly: JOINT,
  qualifying_surviving_spouse: JOINT,
};
const MOST_CAPITAL_LOSS = { separate: 1500, other: 3000 };
const MOST_BENEFITS_TAXED = 0.85;
const MEDICARE = 0.0145;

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

function checkForm1040({ f1040, s1, s2, s3 }: Forms, { sources }: Family) {
  f1040.is("8", s1.add("10"), "Schedule 1 line 10");
  f1040.is("9", f1040.add("1z", "2b", "3b", "4b", "5b", "6b", "7", "8"), "the sum of the income");
  f1040.is("10", s1.add("26"), "Schedule 1 line 26");
  f1040.is("11", f1040.add("9") - f1040.add("10"), "line 9 less line 10");
  const taxable = f1040.add("11") - f1040.add("12", "13");
  f1040.is("15", Math.max(0, taxable), "line 11 less lines 12 and 13");
  f1040.is("20", s3.add("8"), "Schedule 3 line 8");
  /* A premium credit paid back is in the tax too, and the facts have no line for it. */
  if (!sources.some(({ form, lastYear }) => form === "1095-a" && lastYear)) {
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

function checkGains({ f1040, sD }: Forms, family: Family, problems: string[]) {
  if (!family.lastYear.scheduleD) return;
  const gain = sD.add("7", "15");
  sD.is("16", gain, "line 7 plus line 15");
  f1040.is("7", gain < 0 ? sD.add("21") : gain, "the gain, or the loss allowed on line 21");
  const separate = inYear(family.filingStatus, "lastYear") === "married_filing_separately";
  const most = MOST_CAPITAL_LOSS[separate ? "separate" : "other"];
  if (gain < 0 && sD.add("21") !== Math.max(gain, -most)) {
    problems.push(`2024 Schedule D line 21 is not the loss, up to $${most}`);
  }
}

/* Form 8959 line 24: what employers withheld of the extra Medicare tax. It is in line 25d. */
function extraMedicareWithheld({ w2s }: Documents2024): number {
  const isWithheld = w2s.some(({ box5 = 0 }) => medicareTax(box5) - box5 * MEDICARE > 1);
  if (!isWithheld) return 0;
  return sum(...w2s.map(({ box5 = 0, box6 = 0 }) => box6 - box5 * MEDICARE));
}

function checkSources({ f1040, f540 }: Forms, family: Family, documents: Documents2024) {
  const { noDocument = {}, form540 } = family.lastYear;
  for (const [name, amount] of Object.entries(documents.sums)) {
    const line = name as DocumentLine;
    const wanted = sum(amount, noDocument[line]?.amount);
    if (line === "caLine71") {
      if (form540) f540.is("71", wanted, "the California tax on the documents");
      continue;
    }
    const extra = line === "line25d" ? extraMedicareWithheld(documents) : 0;
    f1040.is(line.slice(4), wanted + extra, "the sum of the documents");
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

/* The federal lines are rounded one by one; the FTB's table goes in steps of $100. */
const CLOSE_TAX = { federal: 2, california: 6 };

function checkTax({ f1040, sD, f540 }: Forms, family: Family, problems: string[]) {
  const { scheduleD, form540, otherTaxMethod } = family.lastYear;
  if (otherTaxMethod) return;
  const status = inYear(family.filingStatus, "lastYear");
  /* Without Schedule D, line 7 is a fund's capital gain distributions. */
  const longTerm = scheduleD ? Math.min(sD.add("15"), sD.add("16")) : f1040.add("7");
  const gains = f1040.add("3a") + Math.max(0, longTerm);
  const tell = (line: string, typed: number, tax: number, close: number) => {
    if (Math.abs(typed - tax) <= close) return;
    problems.push(
      `2024 ${line} is ${typed}, but the tax on that income is ${roundDollars(tax)}: name another way to figure it in otherTaxMethod`,
    );
  };
  const federal = federalTax2024(f1040.add("15"), gains, status);
  tell("Form 1040 line 16", f1040.add("16"), federal, CLOSE_TAX.federal);
  if (!form540) return;
  const california = californiaTax2024(f540.add("19"), status);
  tell("Form 540 line 31", f540.add("31"), california, CLOSE_TAX.california);
  f540.holds("31", "48");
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
  const documents = documents2024(family);
  checkForm1040(forms, family);
  checkSchedules(forms);
  checkDeduction(forms, family);
  checkGains(forms, family, problems);
  checkSources(forms, family, documents);
  checkForm540(forms, family);
  checkTax(forms, family, problems);
  if (forms.f1040.add("6b") > forms.f1040.add("6a") * MOST_BENEFITS_TAXED + CLOSE) {
    problems.push("2024 Form 1040 line 6b is more than 85% of line 6a");
  }
  return problems;
}
