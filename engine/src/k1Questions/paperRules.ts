/*
 * What the K-1 or its attached statements print and the recorded K-1 does not
 * have yet. The answers go on the K-1 fact (facts/kinds/scheduleK1.ts).
 */

import { scheduleK3Of, section199AStatementsOf, type K1Form } from "../facts/index.js";
import type { PassThroughItem } from "../federal/passThrough/items.js";
import { RENTAL_TYPES, roleOf } from "../federal/passThrough/itemTypes.js";
import { amountMissing } from "../federal/passThrough/openFacts.js";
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
  "1041": ["11 B"],
};

const unnamed = ({ entity }: K1Case) =>
  entity.items.filter(
    (item) =>
      item.kind === undefined &&
      KIND_BOXES[entity.form].includes(`${item.box} ${item.code ?? ""}`.trim()),
  );

const isUnnamed = (k1: K1Case, item: PassThroughItem) => unnamed(k1).includes(item);

/* The boxes printed STMT whose line needs an amount, apart from the ones above: their lines come with amounts. */
const withoutAmount = (k1: K1Case) =>
  k1.entity.items.filter((item) => amountMissing(k1.entity.form, item) && !isUnnamed(k1, item));

/* An S corporation's box 16 printed STMT: Form 7203 waits for the amount (basisAnswers.ts). */
const basisWithoutAmount = (k1: K1Case) =>
  k1.entity.items.filter((item) => item.amount === undefined && roleOf(item.type) === "basis");

const places = (items: ReadonlyArray<PassThroughItem>) => listed(items.map(placeOf));

const statementTotal = (items: ReadonlyArray<PassThroughItem>) =>
  `The K-1 prints STMT, not an amount, in ${places(items)}. What total does the attached statement give for each?`;

/* A gain on business property next to a business and a rental: each is an activity of its own. */
const unplacedPropertyGain = (k1: K1Case) => {
  const kinds = new Set(
    k1.entity.items
      .filter(({ type }) => type === "ordinary_business_income" || RENTAL_TYPES.includes(type))
      .map(({ type }) => type),
  );
  return kinds.size < 2
    ? []
    : k1.entity.items.filter(
        (item) => item.type === "net_section_1231_gain" && item.kind === undefined,
      );
};

const k3Attached = ({ entity }: K1Case) =>
  entity.k1.form !== "1041" && entity.k1.scheduleK3Attached === true;

const k3Unread = (k1: K1Case) => !isTrust(k1) && scheduleK3Of(k1.entity.k1) === undefined;

export const PAPER_RULES: ReadonlyArray<QuestionRule> = [
  ofPaper(
    ["boxes.amount"],
    (k1) => withoutAmount(k1).length > 0,
    (k1) => statementTotal(withoutAmount(k1)),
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
      `The attached statement explains ${places(unnamed(k1))}. What does it call each line, and how much is each?`,
  ),
  ofPaper(
    ["boxes.kind"],
    (k1) => unplacedPropertyGain(k1).length > 0,
    (k1) =>
      `The amount in ${places(unplacedPropertyGain(k1))} is from selling property. Which activity does the attached statement put it with: the business, the rental real estate, or the other rental?`,
  ),
  ofPaper(
    ["section199A"],
    (k1) =>
      has(k1, "section_199a_information") && section199AStatementsOf(k1.entity.k1).length === 0,
    "The K-1 points to a section 199A (qualified business income) statement. Can you upload that page? If not, for each business on it: its name, the qualified business income, the W-2 wages, the property amount (UBIA), and whether it is marked as a specified service business.",
  ),
  ofPaper(
    ["scheduleK3"],
    (k1) => k3Attached(k1) && k3Unread(k1),
    (k1) =>
      `The K-1 says that a Schedule K-3 is attached. Can you upload it? ${capital(entityWord(k1))} may have put it on the website where you got the K-1. If you would rather read it out: does it show foreign income or foreign tax, and for which countries? Does it show an amount for a foreign corporation, such as a distribution, a controlled foreign corporation or a PFIC?`,
  ),
  ofPaper(
    ["scheduleK3"],
    (k1) => !k3Attached(k1) && k3Unread(k1) && has(k1, "foreign_tax_paid"),
    (k1) =>
      `The K-1 shows foreign tax that you paid. The credit for it needs a Schedule K-3. Can you ask ${entityWord(k1)} for that schedule and upload it?`,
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
  ofPaper(
    ["partnerType"],
    (k1) =>
      k1.entity.k1.form === "1065" &&
      k1.entity.k1.partnerType === undefined &&
      has(k1, "self_employment_earnings"),
    "Which box is checked in item G of the K-1: general partner or LLC member-manager, or limited partner or other LLC member?",
  ),
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
