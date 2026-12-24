/*
 * The lines of last year's (2024) return. The author types them, and they are
 * printed as typed: no tax is figured here. The sums and copies that the forms
 * print ("Add lines 22 and 23") are checked against the typed lines and fill
 * the ones left out, so a packet always adds up.
 */

import { isEmployerPlanDistribution } from "../../../src/facts/index.js";
import { roundDollars, sum } from "../../../src/money.js";
import MAP from "./map2024.json" with { type: "json" };
import {
  columnsOf,
  filesScheduleB,
  sumOf,
  type Documents2024,
  type SaleBox,
  type Sales2024,
} from "./return2024Documents.js";

export type Form2024 = keyof typeof MAP;

/* The amount lines a form prints. A key that it does not print is a compile error. */
export type Lines2024<Form extends Form2024> = {
  [Line in keyof (typeof MAP)[Form]["lines"]]?: number;
};

/* Lines of each form that the packet holds. */
export type AllLines2024 = { [Form in Form2024]?: Lines2024<Form> };

type Lines = Partial<Record<string, number>>;
type Filled = Partial<Record<Form2024, Lines>>;

interface Rule {
  /* "form.line" */
  line: string;
  /* Lines of the same form ("22 + 23") or of another one ("schedule2.21"). */
  terms: string;
  /* "zero": below zero prints 0. "blank": below zero prints nothing. */
  floor?: "zero" | "blank";
  /* The rule holds only when the packet has this form or line, or has not. */
  when?: string;
  unless?: string;
}

const letters = (line: string, from: string): string =>
  [...from].map((letter) => line + letter).join(" + ");

/* In an order where each rule's terms are settled before it. */
const RULES: Rule[] = [
  { line: "scheduleB.line4", terms: "2 - 3" },
  { line: "scheduleD.line7", terms: "1a.h + 1b.h + 2.h + 3.h + 4 + 5 + 6" },
  { line: "scheduleD.line15", terms: "8a.h + 8b.h + 9.h + 10.h + 11 + 12 + 13 + 14" },
  { line: "scheduleD.line16", terms: "7 + 15" },
  { line: "schedule1.line9", terms: letters("8", "abcdefghijklmnopqrstuvz") },
  { line: "schedule1.line10", terms: "1 + 2a + 3 + 4 + 5 + 6 + 7 + 9" },
  { line: "schedule1.line25", terms: letters("24", "abcdefghijkz") },
  {
    line: "schedule1.line26",
    terms: "11 + 12 + 13 + 14 + 15 + 16 + 17 + 18 + 19a + 20 + 21 + 23 + 25",
  },
  { line: "form1040.line1z", terms: letters("1", "abcdefgh") },
  { line: "form1040.line2b", terms: "scheduleB.4", when: "scheduleB" },
  { line: "form1040.line3b", terms: "scheduleB.6", when: "scheduleB" },
  { line: "form1040.line7", terms: "scheduleD.21", when: "scheduleD.line21" },
  {
    ...{ line: "form1040.line7", terms: "scheduleD.16", floor: "blank" },
    ...{ when: "scheduleD", unless: "scheduleD.line21" },
  },
  { line: "form1040.line8", terms: "schedule1.10" },
  { line: "form1040.line9", terms: "1z + 2b + 3b + 4b + 5b + 6b + 7 + 8" },
  { line: "form1040.line10", terms: "schedule1.26" },
  { line: "form1040.line11", terms: "9 - 10" },
  { line: "scheduleA.line2", terms: "form1040.11", when: "scheduleA.line1" },
  { line: "scheduleA.line4", terms: "1 - 3", floor: "zero", when: "scheduleA.line1" },
  { line: "scheduleA.line5d", terms: "5a + 5b + 5c" },
  { line: "scheduleA.line7", terms: "5e + 6" },
  { line: "scheduleA.line8e", terms: "8a + 8b + 8c" },
  { line: "scheduleA.line10", terms: "8e + 9" },
  { line: "scheduleA.line14", terms: "11 + 12 + 13" },
  { line: "scheduleA.line17", terms: "4 + 7 + 10 + 14 + 15 + 16" },
  { line: "form1040.line12", terms: "scheduleA.17", when: "scheduleA" },
  { line: "form1040.line14", terms: "12 + 13" },
  { line: "form1040.line15", terms: "11 - 14", floor: "zero" },
  { line: "schedule8812.line1", terms: "form1040.11" },
  { line: "schedule8812.line2d", terms: "2a + 2b + 2c" },
  { line: "schedule8812.line3", terms: "1 + 2d" },
  { line: "schedule8812.line8", terms: "5 + 7" },
  { line: "schedule8812.line12", terms: "8 - 11", floor: "blank" },
  { line: "schedule8812.line16a", terms: "12 - 14", floor: "zero", when: "schedule8812.line14" },
  { line: "form8959.line4", terms: "1 + 2 + 3" },
  { line: "form8959.line6", terms: "4 - 5", floor: "zero" },
  { line: "form8959.line12", terms: "8 - 11", floor: "zero", when: "form8959.line8" },
  { line: "form8959.line18", terms: "7 + 13 + 17" },
  { line: "form8959.line20", terms: "1" },
  { line: "form8959.line22", terms: "19 - 21", floor: "zero" },
  { line: "form8959.line24", terms: "22 + 23" },
  { line: "form8960.line1", terms: "form1040.2b" },
  { line: "form8960.line2", terms: "form1040.3b" },
  { line: "form8960.line4c", terms: "4a + 4b" },
  { line: "form8960.line5d", terms: "5a + 5b + 5c" },
  { line: "form8960.line8", terms: "1 + 2 + 3 + 4c + 5d + 6 + 7" },
  { line: "form8960.line9d", terms: "9a + 9b + 9c" },
  { line: "form8960.line11", terms: "9d + 10" },
  { line: "form8960.line12", terms: "8 - 11", floor: "zero" },
  { line: "form8960.line13", terms: "form1040.11" },
  { line: "form8960.line15", terms: "13 - 14", floor: "zero" },
  { line: "schedule2.line1z", terms: letters("1", "abcdefy") },
  { line: "schedule2.line3", terms: "1z + 2" },
  { line: "schedule2.line7", terms: "5 + 6" },
  { line: "schedule2.line11", terms: "form8959.18" },
  { line: "schedule2.line12", terms: "form8960.17" },
  { line: "schedule2.line18", terms: letters("17", "abcdefghijklmnopqz") },
  {
    line: "schedule2.line21",
    terms: "4 + 7 + 8 + 9 + 10 + 11 + 12 + 13 + 14 + 15 + 16 + 18 + 19",
  },
  { line: "schedule3.line7", terms: letters("6", "abcdfghijklmz") },
  { line: "schedule3.line8", terms: "1 + 2 + 3 + 4 + 5a + 5b + 7" },
  { line: "schedule3.line14", terms: letters("13", "abcdz") },
  { line: "schedule3.line15", terms: "9 + 10 + 11 + 12 + 14" },
  { line: "form1040.line17", terms: "schedule2.3" },
  { line: "form1040.line18", terms: "16 + 17" },
  { line: "form1040.line19", terms: "schedule8812.14" },
  { line: "form1040.line20", terms: "schedule3.8" },
  { line: "form1040.line21", terms: "19 + 20" },
  { line: "form1040.line22", terms: "18 - 21", floor: "zero" },
  { line: "form1040.line23", terms: "schedule2.21" },
  { line: "form1040.line24", terms: "22 + 23", floor: "zero" },
  { line: "form1040.line25c", terms: "form8959.24", when: "form8959" },
  { line: "form1040.line25d", terms: "25a + 25b + 25c" },
  { line: "form1040.line28", terms: "schedule8812.27", when: "schedule8812" },
  { line: "form1040.line31", terms: "schedule3.15" },
  { line: "form1040.line32", terms: "27 + 28 + 29 + 31" },
  { line: "form1040.line33", terms: "25d + 26 + 32" },
  { line: "form1040.line34", terms: "33 - 24", floor: "blank" },
  { line: "form1040.line35a", terms: "34 - 36 - 38", floor: "blank" },
  { line: "form1040.line37", terms: "24 - 33 + 38", floor: "blank" },
];

const place = (id: string): [form: Form2024, line: string] => {
  const dot = id.indexOf(".");
  return [id.slice(0, dot) as Form2024, id.slice(dot + 1)];
};

const read = (filled: Filled, id: string): number | undefined => {
  const [form, line] = place(id);
  if (!(line in MAP[form].lines)) throw new Error(`2024 ${form} prints no ${line}`);
  return filled[form]?.[line];
};

/* A typed line must equal `amount`. A blank one takes it, and stays blank at zero. */
function settle(filled: Filled, id: string, amount: number, reason: string, zeroPrints = false) {
  const typed = read(filled, id);
  if (typed === amount || (typed === undefined && amount === 0 && !zeroPrints)) return;
  if (typed !== undefined) {
    throw new Error(`2024 ${id} is typed as ${typed}, but ${reason} makes ${amount}`);
  }
  const [form, line] = place(id);
  const lines = filled[form];
  if (lines === undefined) throw new Error(`2024 ${form} is missing: ${reason} makes ${amount}`);
  lines[line] = amount;
}

const holds = (filled: Filled, id: string): boolean =>
  (id.includes(".") ? read(filled, id) : filled[id as Form2024]) !== undefined;

function apply(filled: Filled, { line: id, terms, floor, when, unless }: Rule): void {
  const [form] = place(id);
  if (!holds(filled, form)) return;
  if (when !== undefined && !holds(filled, when)) return;
  if (unless !== undefined && holds(filled, unless)) return;
  const words = `+ ${terms}`.split(" ");
  const values = words.flatMap((word, i) => {
    if (i % 2 === 0) return [];
    const [other, line] = /^[a-z]/.test(word) ? place(word) : [form, word];
    const value = read(filled, `${other}.line${line}`);
    return value === undefined ? [] : [words[i - 1] === "-" ? -value : value];
  });
  const amount = floor === undefined ? sum(...values) : Math.max(0, sum(...values));
  settle(filled, id, amount, `"${terms}"`, floor === "zero" && values.length > 0);
}

const SALE_LINES: Record<SaleBox, string> = {
  ...{ "1a": "1a", A: "1b", B: "2", C: "3" },
  ...{ "8a": "8a", D: "8b", E: "9", F: "10" },
};

function settleSales(filled: Filled, sales: Sales2024): void {
  for (const [box, rows] of sales) {
    const { proceeds, cost, adjustment, gain } = columnsOf(rows);
    /* Lines 1a and 8a have no column (g). */
    const columns = { d: proceeds, e: cost, ...(!box.endsWith("a") && { g: adjustment }), h: gain };
    for (const [letter, amount] of Object.entries(columns)) {
      settle(filled, `scheduleD.line${SALE_LINES[box]}.${letter}`, amount, `the sales of ${box}`);
    }
  }
}

/* Line 4a or 5a is written only when a part of the distribution is not taxed. */
function settleGross(filled: Filled, documents: Documents2024): void {
  for (const line of ["4", "5"]) {
    const rows = documents.retirement.filter(
      (row) => isEmployerPlanDistribution(row) === (line === "5"),
    );
    const gross = roundDollars(sum(...rows.map((row) => row.box1)));
    if (gross === (read(filled, `form1040.line${line}b`) ?? 0)) continue;
    settle(filled, `form1040.line${line}a`, gross, "Form 1099-R box 1");
  }
}

function settleDocuments(filled: Filled, documents: Documents2024, foreignAccount?: string): void {
  const settleTotal = (id: string, amount: number) =>
    settle(filled, id, amount, "what the 2024 documents add up to");
  if (filesScheduleB(documents, foreignAccount)) {
    filled.scheduleB ??= {};
    settleTotal("scheduleB.line2", sumOf(documents.interest));
    settleTotal("scheduleB.line6", sumOf(documents.dividends));
  } else {
    settleTotal("form1040.line2b", sumOf(documents.interest));
    settleTotal("form1040.line3b", sumOf(documents.dividends));
  }
  for (const [id, amount] of documents.totals) {
    if (holds(filled, place(id)[0])) settleTotal(id, amount);
    else if (id === "scheduleD.line13") settleTotal("form1040.line7", amount);
  }
  settleGross(filled, documents);
}

/* Every line the packet prints, by form. Throws where the typed lines do not add up. */
export function completeLines(
  typed: AllLines2024,
  documents: Documents2024,
  sales: Sales2024,
  foreignAccount?: string,
): Filled {
  const filled: Filled = {};
  for (const [name, lines] of Object.entries(typed)) {
    if (lines === undefined) continue;
    const form = name as Form2024;
    const negative: readonly string[] = MAP[form].negative;
    filled[form] = {};
    for (const [line, amount] of Object.entries(lines as Lines)) {
      if (amount === undefined) continue;
      read(filled, `${form}.${line}`);
      if (!Number.isInteger(amount)) throw new Error(`2024 ${form} ${line}: whole dollars only`);
      if (negative.includes(line) && amount > 0) {
        throw new Error(`2024 ${form} ${line} is printed in parentheses: type it below zero`);
      }
      filled[form][line] = amount;
    }
  }
  settleSales(filled, sales);
  settleDocuments(filled, documents, foreignAccount);
  RULES.forEach((rule) => apply(filled, rule));
  return filled;
}
