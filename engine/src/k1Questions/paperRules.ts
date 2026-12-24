/*
 * What the K-1 or its attached statements print and the recorded K-1 does not
 * have yet. The answers go on the K-1 fact (facts/kinds/scheduleK1.ts).
 */

import {
  scheduleK3Of,
  section199AStatementsOf,
  type K1Form,
  type K3CountryIncome,
  type Section199AStatement,
} from "../facts/index.js";
import { isSection1231, section1231KindMissing } from "../federal/passThrough/activityType.js";
import type { PassThroughItem } from "../federal/passThrough/items.js";
import { roleOf, type ItemType } from "../federal/passThrough/itemTypes.js";
import { amountMissing } from "../federal/passThrough/openFacts.js";
import { unrecaptured1250Unplaced } from "../federal/passThrough/unrecaptured1250.js";
import { formatDollars, sum } from "../money.js";
import {
  entityWord,
  has,
  isShareholder,
  isTrust,
  listed,
  ofPaper,
  placeOf,
  stockBasisKeyOf,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

/*
 * The boxes whose title does not say what the amount is: the statement has a
 * line for each amount and names it (K1_BOX_KINDS in facts/kinds/scheduleK1.ts).
 */
const PARTNERSHIP_KIND_BOXES = ["11 A", "11 ZZ", "13 L", "13 ZZ", "20 AK", "20 ZZ"];
const KIND_BOXES: Readonly<Record<K1Form, ReadonlyArray<string>>> = {
  "1065": PARTNERSHIP_KIND_BOXES,
  "8865": PARTNERSHIP_KIND_BOXES,
  "1120-S": ["10 A", "10 ZZ", "12 L", "12 ZZ", "17 ZZ"],
  "1041": ["11 B", "14 ZZ"],
};

const unnamed = ({ entity }: K1Case) =>
  entity.items.filter(
    (item) =>
      item.kind === undefined &&
      KIND_BOXES[entity.form].includes(`${item.box} ${item.code ?? ""}`.trim()),
  );

/*
 * Box 20 has "other information": a partnership's section 475 gain (code AK) is
 * reported there "separately from any other ordinary gain or loss"
 * (irs-1065k1-inst-2025::sec::part-xiii::b05), and nothing says whether box 1 has it too.
 */
const mayRepeat = (k1: K1Case) => unnamed(k1).some(({ box }) => box === "20");

const isUnnamed = (k1: K1Case, item: PassThroughItem) => unnamed(k1).includes(item);

/* Every box printed STMT that still has no amount. */
export const amountsUnread = ({ entity }: K1Case) =>
  entity.items.filter((item) => item.amount === undefined);

const unplaced1250 = ({ entity }: K1Case) => unrecaptured1250Unplaced(entity);

/* The boxes printed STMT whose line needs an amount, apart from the ones above: their lines come with amounts. */
const withoutAmount = (k1: K1Case) =>
  k1.entity.items.filter(
    (item) =>
      amountMissing(k1.entity.form, item) &&
      !isUnnamed(k1, item) &&
      !unplaced1250(k1).includes(item),
  );

/* An S corporation's box 16 printed STMT: Form 7203 waits for the amount (basisAnswers.ts). */
const basisWithoutAmount = (k1: K1Case) =>
  k1.entity.items.filter((item) => item.amount === undefined && roleOf(item.type) === "basis");

const places = (items: ReadonlyArray<PassThroughItem>) => listed(items.map(placeOf));

export const statementTotal = (items: ReadonlyArray<PassThroughItem>) =>
  `The K-1 prints STMT, not an amount, in ${places(items)}. What total does the attached statement give for each?`;

/* A gain or loss on business property whose activity the K-1 does not show, and it decides something (activityType.ts). */
const unplacedPropertyGain = ({ entity }: K1Case) =>
  section1231KindMissing(entity)
    ? entity.items.filter((item) => isSection1231(item) && item.kind === undefined)
    : [];

/*
 * What a recorded section 199A statement leaves out and Form 8995-A needs: the
 * specified service answer, above an income limit the W-2 wages and the property
 * amount, and with a section 1231 amount on the K-1 the statement's line for it
 * (qbi/form4797.ts).
 */
const QBI_PARTS: ReadonlyArray<[keyof Section199AStatement, string]> = [
  [
    "section1231Income",
    "does it have a line for a section 1231 gain or loss, and how much (0 if no line)?",
  ],
  ["w2Wages", "what are the W-2 wages (0 if blank)?"],
  ["qualifiedPropertyUbia", "what is the property amount, UBIA (0 if blank)?"],
  [
    "specifiedService",
    "is the business marked as a specified service trade or business (SSTB), such as health, law, accounting, consulting or investing?",
  ],
];
const trades = (k1: K1Case) =>
  section199AStatementsOf(k1.entity.k1).filter(
    (trade) => trade.qualifiedBusinessIncome !== undefined,
  );
const qbiPartsMissing = (k1: K1Case) =>
  QBI_PARTS.filter(
    ([field]) =>
      (field !== "section1231Income" || k1.entity.items.some(isSection1231)) &&
      trades(k1).some((trade) => trade[field] === undefined),
  );

/* No statement is on file, or one with none of the amounts that it is for: a part of an answer took the place of the rest. */
const statementMissing = ({ entity }: K1Case) =>
  section199AStatementsOf(entity.k1).every(
    (each) =>
      each.qualifiedBusinessIncome === undefined &&
      each.qualifiedPtpIncome === undefined &&
      each.section199ADividends === undefined,
  );

const k3Attached = ({ entity }: K1Case) =>
  entity.k1.form !== "1041" && entity.k1.scheduleK3Attached === true;

const k3Unread = (k1: K1Case) => !isTrust(k1) && scheduleK3Of(k1.entity.k1) === undefined;

/* What Schedule K-3 prints for each country, the K-1 item whose total it is a part of, and its name. */
const K3_PARTS: ReadonlyArray<[(row: K3CountryIncome) => number, ItemType, string]> = [
  [(row) => sum(row.interest), "interest", "interest"],
  [(row) => sum(row.ordinaryDividends, row.qualifiedDividends), "ordinary_dividends", "dividends"],
  [(row) => sum(row.foreignTax), "foreign_tax_paid", "foreign tax"],
];

/*
 * The parts of Schedule K-3 that are more than the K-1's own box, so one of the
 * papers was misread: line 7 of the schedule leaves out the qualified dividends and
 * box 6a does not. The credit would be too large. A dollar for each country is
 * rounding, and a box printed STMT says nothing.
 */
function k3AboveK1({ entity }: K1Case): string[] {
  const schedule = scheduleK3Of(entity.k1);
  if (schedule === undefined || schedule.comparedWithK1 === true) return [];
  const rows = schedule.foreignIncome;
  return K3_PARTS.flatMap(([partOf, type, name]) => {
    const shown = sum(...rows.map(partOf));
    const items = entity.items.filter((item) => item.type === type);
    const printed = sum(...items.map((item) => item.amount));
    if (items.some((item) => item.amount === undefined)) return [];
    if (shown <= printed + rows.length) return [];
    return [`$${formatDollars(shown)} of ${name} (the K-1 has $${formatDollars(printed)})`];
  });
}

export const PAPER_RULES: ReadonlyArray<QuestionRule> = [
  ofPaper(
    ["boxes.amount"],
    (k1) => withoutAmount(k1).length > 0,
    (k1) => statementTotal(withoutAmount(k1)),
    { always: true },
  ),
  ofPaper(
    ["boxes.amount"],
    (k1) => isShareholder(k1) && basisWithoutAmount(k1).length > 0,
    (k1) => statementTotal(basisWithoutAmount(k1)),
    { waitsFor: stockBasisKeyOf },
  ),
  ofPaper(
    ["boxes.kind"],
    (k1) => unnamed(k1).length > 0,
    (k1) =>
      `The attached statement explains ${places(unnamed(k1))}. What does it call each line, and how much is each?${mayRepeat(k1) ? " If it is in box 20: does the statement say that the amount is already in box 1 or box 11?" : ""}`,
    { always: true },
  ),
  ofPaper(
    ["boxes.kind"],
    (k1) => unplacedPropertyGain(k1).length > 0,
    (k1) =>
      `The amount in ${places(unplacedPropertyGain(k1))} is from selling property. Which activity does the attached statement put it with: the business, the rental real estate, or the other rental?`,
  ),
  ofPaper(
    ["boxes.kind"],
    (k1) => unplaced1250(k1).length > 0,
    (k1) =>
      `The gain in ${places(unplaced1250(k1))}, unrecaptured section 1250 gain, is on buildings. How much of it does the attached statement say is from property that ${entityWord(k1)} itself sold? And how much from an interest in another partnership, or from an estate, a trust, a mutual fund or a REIT? If no statement came with the K-1, it is all from ${entityWord(k1)}'s own property.`,
    { always: true },
  ),
  ofPaper(
    ["section199A"],
    (k1) => has(k1, "section_199a_information") && statementMissing(k1),
    "The K-1 points to a section 199A (qualified business income) statement. Can you upload that page? If not, for each business on it: its name, the qualified business income or every income and deduction line, a section 1231 gain or loss apart, the W-2 wages, the property amount (UBIA), and whether it is marked as a specified service business.",
    { always: true },
  ),
  ofPaper(
    ["section199A"],
    (k1) => qbiPartsMissing(k1).length > 0,
    (k1) =>
      `${trades(k1).length > 1 ? "For each business on the" : "On the"} K-1's section 199A statement: ${qbiPartsMissing(
        k1,
      )
        .map(([, text]) => text)
        .join(" And ")}`,
  ),
  ofPaper(
    ["scheduleK3"],
    (k1) => k3Attached(k1) && k3Unread(k1),
    (k1) =>
      `The K-1 says that a Schedule K-3 is attached. Can you upload it? ${capital(entityWord(k1))} may have put it on the website where you got the K-1. If you would rather read it out: does it show foreign income or foreign tax, and for which countries? Does it show an amount for a foreign corporation, such as a distribution, a controlled foreign corporation or a PFIC?`,
    { always: true },
  ),
  ofPaper(
    ["scheduleK3"],
    (k1) => !k3Attached(k1) && k3Unread(k1) && has(k1, "foreign_tax_paid"),
    (k1) =>
      `The K-1 shows foreign tax that you paid. The credit for it needs a Schedule K-3. Can you ask ${entityWord(k1)} for that schedule and upload it?`,
  ),
  ofPaper(
    ["scheduleK3"],
    (k1) => k3AboveK1(k1).length > 0,
    (k1) =>
      `The Schedule K-3 shows more than the K-1 itself: ${listed(k3AboveK1(k1))}. Can you read both again? The schedule's line for ordinary dividends leaves out the qualified dividends. If both papers do say this, tell me so.`,
    { always: true },
  ),
  ofPaper(
    ["foreignIncome"],
    ({ entity: { k1, items } }) =>
      k1.form === "1041" &&
      k1.foreignIncome === undefined &&
      items.some((item) => item.type === "foreign_tax_paid"),
    "The K-1 shows foreign tax in box 14 code B. What does the trustee's statement say about the foreign income behind it: the total, the part that is qualified dividends, the country, and whether it is dividends or interest?",
  ),
  ofPaper(
    ["liabilities"],
    ({ entity: { k1 } }) =>
      k1.form === "1065" &&
      (k1.liabilitiesAtStart === undefined) !== (k1.liabilitiesAtEnd === undefined),
    "Item K1 of the K-1 has two columns for your share of the partnership's debts, the beginning and the end of the year. What does each column say on each line? A blank is 0.",
  ),
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
