/* Whether a family's recipe and its pages keep the rules that the types cannot hold. */

import { sum } from "../../../src/money.js";
import { drawnProblems, leavesOf } from "../../helpers/drawnValues.js";
import type { DrawnValue } from "../documents/draw.js";
import type { PrintedW2 } from "../documents/printedW2.js";
import type { FamilyScenario } from "./family.js";
import { familyDocuments, TAX_YEARS, type FamilyDocument, type Year } from "./familyDocuments.js";
import { ISSUERS, type Issuer, type IssuerId } from "./issuers.js";
import { medicareTax, PAYROLL, socialSecurityTax } from "./pay.js";

const twoDigits = (number: number): string => String(number).padStart(2, "0");

/* Every number that reads as an ID or a phone must be a made-up one of this family or an issuer. */
function numberProblems(scenario: FamilyScenario): string[] {
  const { family } = scenario;
  const first = 9100 + 20 * (family.number - 1);
  const isOwnSsn = (last: number) => last >= first && last < first + 20;
  const issuers = new Set<string>(Object.values(ISSUERS).map(({ tin }) => tin));
  const ownBlock = `00-009${twoDigits(family.number)}`;
  const texts = leavesOf({ facts: scenario.facts, sources: family.sources })
    .map(([, value]) => value)
    .filter((value) => typeof value === "string");
  const wrong = texts.filter(
    (text) =>
      (/^\d{3}-\d\d-\d{4}$/.test(text) &&
        !(text.startsWith("400-00-") && isOwnSsn(Number(text.slice(-4))))) ||
      (/^\d\d-\d{7}$/.test(text) && !issuers.has(text) && !text.startsWith(ownBlock)) ||
      (/^\(?\d{3}\)?[ -]\d{3}-\d{4}$/.test(text) && !/555-01\d\d$/.test(text)),
  );
  return [...new Set(wrong)].map((text) => `${text} is not one of the made-up numbers`);
}

function issuerProblems({ family }: FamilyScenario): string[] {
  const used = new Map<string, Issuer>(family.sources.map(({ issuer }) => [issuer.id, issuer]));
  const all: Issuer[] = [...Object.values(ISSUERS)];
  for (const issuer of used.values()) {
    if (ISSUERS[issuer.id as IssuerId]?.tin !== issuer.tin) all.push(issuer);
  }
  const twice = (["id", "name", "tin", "phone"] as const).flatMap((part) => {
    const values = all.map((issuer) => issuer[part]);
    return values
      .filter((value, index) => values.indexOf(value) < index)
      .map((value) => `two issuers have the ${part} ${value}`);
  });
  const misspelled = family.sources.flatMap(({ issuer, options }) =>
    Object.values(options.printedAs ?? {})
      .filter((name) => name !== issuer.name && !issuer.spellings.includes(name))
      .map((name) => `"${name}" is not one of the spellings of ${issuer.id} (issuers.ts)`),
  );
  return [...twice, ...misspelled];
}

/* Withheld a little differently each payday, so a year's total may be some cents off. */
const CENTS_OFF = 0.5;

function w2Problems(w2: PrintedW2, year: Year): string[] {
  const { box1, box2, box3 = 0, box4 = 0, box5 = 0, box6 = 0, box7 = 0, box15, box14 = [] } = w2;
  const { socialSecurityCap, sdi } = PAYROLL[year];
  const isNear = (amount: number, wanted: number) => Math.abs(amount - wanted) <= CENTS_OFF;
  const californiaSdi = sum(
    ...box14.filter(({ label }) => /SDI/i.test(label)).map(({ amount }) => amount),
  );
  const rules: Array<[holds: boolean, problem: string]> = [
    [isNear(box4, socialSecurityTax(box3 + box7)), "box 4 is not 6.2% of boxes 3 and 7"],
    [isNear(box6, medicareTax(box5)), "box 6 is not the Medicare tax on box 5"],
    [box3 + box7 <= socialSecurityCap, `boxes 3 and 7 are over ${socialSecurityCap}`],
    [box2 < box1 * 0.37, "box 2 is over 37% of box 1"],
    [
      box15 !== "CA" || isNear(californiaSdi, box5 * sdi),
      `box 14 does not show CASDI of ${sdi * 100}% of box 5`,
    ],
  ];
  return rules.filter(([holds]) => !holds).map(([, problem]) => problem);
}

/* Pairs of boxes: the first is a part of the second. */
const PARTS: Partial<Record<string, Array<[part: string, whole: string]>>> = {
  "1099-div": [
    ["box1b", "box1a"],
    ["box2b", "box2a"],
  ],
  "1099-r": [
    ["box2a", "box1"],
    ["box4", "box1"],
  ],
  "1099-int": [["box4", "box1"]],
};

function amountProblems(document: FamilyDocument, year: Year): string[] {
  const { form, value, taxYear } = document;
  const boxes = value as Record<string, number | undefined>;
  const parts = (PARTS[form] ?? [])
    .filter(([part, whole]) => (boxes[part] ?? 0) > (boxes[whole] ?? 0))
    .map(([part, whole]) => `${part} is more than ${whole}`);
  const saleDates = leavesOf(value)
    .filter(([path, date]) => path.endsWith("dateSold") && !String(date).endsWith(String(taxYear)))
    .map(([path]) => `${path} is not in ${taxYear}`);
  const w2 = form === "w-2" ? w2Problems(value as PrintedW2, year) : [];
  return [...parts, ...saleDates, ...w2].map((text) => `${taxYear} ${document.file}: ${text}`);
}

const CHECK_IDS =
  /^(form\.(investment|k1|wages|retirement|childcare|rental|business)|line|household|carry|note)\./;

function lastYearCheckProblems({ family, lastYearCheck }: FamilyScenario): string[] {
  const { mustAsk, mustNotAsk, explained = [] } = lastYearCheck;
  const ids = [...mustAsk, ...mustNotAsk, ...explained].map(({ id }) => id);
  const late = family.sources.some(({ options, thisYear }) => options.late && thisYear);
  const arrives = mustAsk.some(({ answer }) => answer.outcome === "document_arrives");
  return [
    ...ids.filter((id) => !CHECK_IDS.test(id)).map((id) => `${id} is no id of the check`),
    ...ids.filter((id, index) => ids.indexOf(id) < index).map((id) => `${id} is listed twice`),
    ...(late === arrives
      ? []
      : ["a late document needs an answer document_arrives in lastYear.ts, and the reverse"]),
  ];
}

/* A form prints what it has a place for of the two parties. The tests of each layout look at the rest. */
const PARTS_OF_PARTIES = [
  ...["issuer", "accountNumber"],
  ...["recipient.tin", "recipient.street", "recipient.cityStateZip"],
];

/** What is wrong with a drawn page: a value left out, changed or drawn over another. */
export const documentProblems = (
  { value, parties, taxYear, file }: FamilyDocument,
  drawn: DrawnValue[],
): string[] =>
  drawnProblems(drawn, value, parties, PARTS_OF_PARTIES).map(
    (problem) => `${taxYear} ${file}: ${problem}`,
  );

/** What is wrong with the recipe: a sentence for each problem, none when it is right. */
export function recipeProblems(scenario: FamilyScenario): string[] {
  const { family } = scenario;
  const people = [family.taxpayer, family.spouse, ...(family.dependents ?? [])].flatMap((person) =>
    person ? [person] : [],
  );
  const files = familyDocuments(family, "thisYear").map(({ file }) => file);
  const issuerPhones = Object.values(ISSUERS).map(({ phone }) => phone);
  const isOwnPhone =
    /^\d{3}-555-01\d\d$/.test(family.phone) && !issuerPhones.includes(family.phone);
  return [
    ...(isOwnPhone ? [] : ["the phone is not 555-01xx, or it is an issuer's"]),
    ...(family.number >= 1 && family.number <= 24 ? [] : ["the number is not 1 to 24"]),
    ...people
      .filter(({ dob }) => !/^\d\d\/\d\d\/\d{4}$/.test(dob))
      .map(({ first }) => `the birth date of ${first} is not MM/DD/YYYY`),
    ...files
      .filter((file, index) => files.indexOf(file) < index)
      .map((file) => `two sources make ${file}: give one of them an id`),
    ...family.sources
      .filter(({ lastYear, thisYear }) => !lastYear && !thisYear)
      .map(({ id }) => `${id} has no year`),
    ...numberProblems(scenario),
    ...issuerProblems(scenario),
    ...(Object.keys(TAX_YEARS) as Year[]).flatMap((year) =>
      familyDocuments(family, year).flatMap((document) => amountProblems(document, year)),
    ),
    ...lastYearCheckProblems(scenario),
  ];
}
