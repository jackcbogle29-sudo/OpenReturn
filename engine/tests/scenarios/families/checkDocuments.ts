/*
 * Whether the boxes of a document could stand together on a real one. A rule
 * says what is usual: a source that breaks it on purpose says why (`unusual`).
 */

import type {
  MarketplaceCoverageFactValue,
  TradeFactValue,
  TrustK1FactValue,
} from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import { leavesOf } from "../../helpers/drawnValues.js";
import type { PrintedPayments } from "../documents/form1099K.js";
import type { PrintedW2 } from "../documents/printedW2.js";
import { ageIn, dayOf } from "./checkPeople.js";
import type { Family, Source } from "./family.js";
import {
  familyDocuments,
  inYear,
  personOf,
  TAX_YEARS,
  type FamilyDocument,
  type Year,
} from "./familyDocuments.js";
import { medicareTax, PAYROLL, socialSecurityTax } from "./pay.js";
import { NO_WAGE_TAX } from "./places.js";

type Rules = Array<[holds: boolean, problem: string]>;
const broken = (rules: Rules): string[] =>
  rules.filter(([holds]) => !holds).map(([, problem]) => problem);

/* Withheld a little differently each payday, so a year's total may be some cents off. */
const CENTS_OFF = 0.5;
const isNear = (amount: number, wanted: number) => Math.abs(amount - wanted) <= CENTS_OFF;

/* Box 12 codes of pay put off: in boxes 3 and 5, not in box 1. The first four share one limit. */
const DEFERRALS = ["D", "E", "AA", "BB", "F", "G", "H", "S"];
const SHARED_LIMIT = ["D", "E", "AA", "BB"];
const ROTH = ["AA", "BB"];

/* Section 402(g), with the catch-up from 50, and from 60 to 63 the larger one of 2025. */
function deferralLimit(age: number, year: Year): number {
  if (year === "lastYear") return age >= 50 ? 30_500 : 23_000;
  if (age >= 60 && age <= 63) return 34_750;
  return age >= 50 ? 31_000 : 23_500;
}

/* The flat 22% on bonuses and shares is the most that is usual on lower pay; 37% is the top rate. */
const mostWithheld = (box1: number): number => box1 * (box1 > 110_000 ? 0.37 : 0.22);

function w2Problems(w2: PrintedW2, year: Year, family: Family, source: Source): string[] {
  const { box1, box2 = 0, box3 = 0, box4 = 0, box5 = 0, box6 = 0, box7 = 0, box11 = 0 } = w2;
  const { box12 = [], box14 = [], box15, box16, box17 = 0, moreStates = [] } = w2;
  const { socialSecurityCap, sdi } = PAYROLL[year];
  const ofCodes = (codes: string[]) =>
    sum(...box12.filter(({ code }) => codes.includes(code)).map(({ amount }) => amount));
  /* "VPDI" is an employer's own plan in place of the state's. */
  const isSdi = ({ label }: { label: string }) => /SDI|VPDI/i.test(label);
  const californiaSdi = sum(...box14.filter(isSdi).map(({ amount }) => amount));
  const fullSdi = box5 * sdi;
  /* A school district or a city can be outside both Social Security and SDI. */
  const isOutside = box3 + box7 === 0;
  /* Someone who moved during the year pays California's tax on a part of the pay. */
  const isPartYear = moreStates.length > 0 || (box16 ?? box1) < box1;
  /* Box 14 and box 11 name what is in one box and not in the other. */
  const named = sum(box11, ...box14.filter((row) => !isSdi(row)).map(({ amount }) => amount));
  const deferred = ofCodes(DEFERRALS.filter((code) => !ROTH.includes(code)));
  const limit = deferralLimit(ageIn(personOf(family, source), year), year);
  const cappedPay = Math.min(box5, socialSecurityCap);
  /* This year's address is the one after a move: a job before it can be in the other state. */
  const homes = [inYear(family.address, "lastYear").state, inYear(family.address, year).state];
  const states = [box15, ...moreStates.map((state) => state.box15)].filter(Boolean) as string[];
  return broken([
    [isNear(box4, socialSecurityTax(box3 + box7)), "box 4 is not 6.2% of boxes 3 and 7"],
    [isNear(box6, medicareTax(box5)), "box 6 is not the Medicare tax on box 5"],
    [box3 + box7 <= socialSecurityCap, `boxes 3 and 7 are over ${socialSecurityCap}`],
    [
      isOutside || box3 + box7 > cappedPay - CENTS_OFF,
      `boxes 3 and 7 are ${box3 + box7}, not ${cappedPay}: box 5 up to the cap, or blank for a job with no Social Security`,
    ],
    [
      box5 === 0 || Math.abs(box5 - deferred - box1) <= named + CENTS_OFF,
      `box 1 is ${box1}, but box 5 less the deferrals in box 12 is ${sum(box5, -deferred)}: name the difference in box 14`,
    ],
    [
      ofCodes(SHARED_LIMIT) <= limit,
      `box 12 defers ${ofCodes(SHARED_LIMIT)}: the limit at that age is ${limit}`,
    ],
    [box2 <= mostWithheld(box1), `box 2 is ${box2}, more than a payroll system takes of ${box1}`],
    [box17 <= (box16 ?? 0) * 0.133, "box 17 is over 13.3% of box 16"],
    [
      !states.includes("CA") ||
        isNear(californiaSdi, fullSdi) ||
        (isOutside && californiaSdi === 0) ||
        (isPartYear && californiaSdi > 0 && californiaSdi < fullSdi),
      `box 14 does not show CASDI of ${sdi * 100}% of box 5`,
    ],
    [
      !states.some((state) => NO_WAGE_TAX.includes(state) && state === box15 && box16),
      `${box15} has no tax on wages: leave boxes 15 to 17 out (no \`state\` in pay())`,
    ],
    [
      homes.some((home) => NO_WAGE_TAX.includes(home)) ||
        states.some((state) => !NO_WAGE_TAX.includes(state)),
      `boxes 15 to 17 name no state that taxes wages, and the family lives in ${homes[1]}`,
    ],
    [
      source.options.layout !== "stacked" || w2.earnings !== undefined,
      "the stacked W-2 starts at gross pay: give it `earnings`, as pay() does",
    ],
  ]);
}

/* Pairs of boxes: the first is a part of the second. */
type Parts = Array<[part: string, whole: string]>;
const DIVIDENDS: Parts = [
  ...["box1b", "box5"].map((part): [string, string] => [part, "box1a"]),
  ...["box2b", "box2c", "box2d"].map((part): [string, string] => [part, "box2a"]),
];
const PARTS: Partial<Record<string, Parts>> = {
  "1099-div": DIVIDENDS,
  "1099-r": [
    ["box2a", "box1"],
    ["box4", "box1"],
  ],
  "1099-g": [["box4", "box1"]],
  "1099-k": [["box1b", "box1a"]],
  "1099-nec": [["box4", "box1"]],
  "ssa-1099": [
    ["box6", "box5"],
    ["paidForLastYear", "box3"],
    ["medicarePremiums", "box3"],
  ],
  "w-2g": [["box4", "box1"]],
};
type Boxes = Record<string, number | undefined>;
const partProblems = (parts: Parts, boxes: Boxes): string[] =>
  parts
    .filter(([part, whole]) => (boxes[part] ?? 0) > (boxes[whole] ?? 0))
    .map(([part, whole]) => `${part} is more than ${whole}`);
const interestProblems = ({ box1 = 0, box3 = 0, box4 = 0 }: Boxes): string[] =>
  broken([[box4 <= sum(box1, box3), "box4 is more than box1 and box3"]]);

/* A box is above zero, but for the gains and losses of a K-1 and of futures. */
const belowZero = ({ form, value }: FamilyDocument): string[] =>
  /^k-1|futures/.test(form)
    ? []
    : leavesOf(value)
        .filter(([path, leaf]) => /(^|\.)box\d+[a-z]?$/.test(path) && Number(leaf) < 0)
        .map(([path, leaf]) => `${path} is ${leaf}: a box is not below zero`);

/* The dates that lie in the document's own year, but for those of a sale. */
const IN_YEAR: Partial<Record<string, RegExp>> = {
  consolidated: /Payments\.\d+\.date$/,
  "foreign-account": /^interest\.\d+\.date$/,
  "w-2g": /^box2$/,
  "1099-s": /^box1$/,
  "3921": /^box2$/,
  "1095-a": /(start|end)Date$/i,
};
function dateProblems({ form, value, taxYear }: FamilyDocument): string[] {
  const dates = leavesOf(value).flatMap(([path, text]) =>
    /^\d\d\/\d\d\/\d{4}$|^\d{4}-\d\d-\d\d$/.test(String(text))
      ? [{ path, text: String(text), day: dayOf(String(text)) }]
      : [],
  );
  return dates.flatMap(({ path, text, day }) => {
    if (!day) return [`${path} is ${text}, which is no day`];
    const year = day.getUTCFullYear();
    const isOfYear = path.endsWith("dateSold") || IN_YEAR[form]?.test(path);
    if (isOfYear) return year === taxYear ? [] : [`${path} is ${text}, not in ${taxYear}`];
    return year > taxYear ? [`${path} is ${text}, after ${taxYear}`] : [];
  });
}

/* Held for more than a year is long-term: Part II of Form 8949. A wash sale adds the older days. */
function saleProblems(value: object): string[] {
  const { sales = [] } = value as { sales?: Array<{ box: string; trade: TradeFactValue }> };
  return sales.flatMap(({ box, trade }) => {
    const [bought, sold] = [dayOf(String(trade.dateAcquired)), dayOf(String(trade.dateSold))];
    if (!bought || !sold) return [];
    const yearLater = new Date(bought);
    yearLater.setUTCFullYear(bought.getUTCFullYear() + 1);
    const part = sold > yearLater ? "partII" : "partI";
    return broken([
      [bought <= sold, `${trade.tradeId} is sold before it is bought`],
      [
        bought > sold || box.startsWith(`${part}.`),
        `${trade.tradeId} is in ${box}, but its dates make it ${part}`,
      ],
    ]);
  });
}

function retirementProblems(value: object, year: Year, family: Family, source: Source): string[] {
  type Printed = Boxes & { box7: string; box2b?: { taxableAmountNotDetermined?: boolean } };
  const { more = [], ...first } = value as unknown as Printed & { more?: Printed[] };
  const { dob } = personOf(family, source);
  /* 59 and a half on some day of the year: a code may be of either side of it. */
  const turns = dayOf(dob);
  turns?.setUTCMonth(turns.getUTCMonth() + 6);
  const yearOf = (turns?.getUTCFullYear() ?? 0) + 59;
  return [first, ...more].flatMap(({ box1, box2a, box2b, box5, box6, box7 }) =>
    broken([
      [
        !box2a ||
          !box5 ||
          !!box2b?.taxableAmountNotDetermined ||
          isNear(box2a, sum(box1) - sum(box5, box6)),
        `box 2a is ${box2a}, but box 1 less what was taxed before (box 5) is ${sum(box1) - sum(box5, box6)}`,
      ],
      [
        !box7.includes("7") || yearOf <= TAX_YEARS[year],
        `box 7 is ${box7} (a normal distribution) before the age of 59½`,
      ],
      [
        !/[12]/.test(box7) || yearOf >= TAX_YEARS[year],
        `box 7 is ${box7} (an early distribution) after the age of 59½`,
      ],
    ]),
  );
}

/* A policy of the Marketplace: its months lie in its dates, and line 33 adds them up. */
function policyProblems(policy: MarketplaceCoverageFactValue, family: Family): string[] {
  const { months, annualTotals, coveredIndividuals } = policy;
  const { policyStartDate = "01/01", policyEndDate = "12/31" } = policy;
  const { taxpayer, spouse, dependents = [] } = family;
  const people = [taxpayer, ...(spouse ? [spouse] : []), ...dependents].map(
    ({ first, last }) => `${first} ${last}`,
  );
  const [firstMonth, lastMonth] = [policyStartDate, policyEndDate].map((date) =>
    Number(date.slice(0, 2)),
  );
  const isCovered = (index: number) => index + 1 >= firstMonth! && index + 1 <= lastMonth!;
  const columns = ["enrollmentPremium", "slcspPremium", "advancePayment"] as const;
  return broken([
    ...columns.map((column): [boolean, string] => [
      isNear(annualTotals[column] ?? 0, sum(...months.map((month) => month[column]))),
      `annualTotals.${column} is not the sum of the months`,
    ]),
    [
      months.every(
        ({ enrollmentPremium = 0, advancePayment = 0 }) => advancePayment <= enrollmentPremium,
      ),
      "an advance payment is more than the month's premium",
    ],
    [
      months.every((month, index) => isCovered(index) || !columns.some((column) => month[column])),
      `a month outside ${policyStartDate} to ${policyEndDate} has a premium: give it {}`,
    ],
    ...coveredIndividuals.map(({ name }): [boolean, string] => [
      people.includes(name),
      `it covers ${name}, who is nobody of the family: ${people.join(", ")}`,
    ]),
  ]);
}

function ofItsForm(document: FamilyDocument, year: Year, family: Family): string[] {
  const { form, value, taxYear, source } = document;
  const boxes = value as Boxes;
  switch (form) {
    case "w-2":
      return w2Problems(value as PrintedW2, year, family, source);
    case "1099-int":
      return interestProblems(boxes);
    case "consolidated": {
      const { dividends = {}, interest = {} } = value as { dividends?: Boxes; interest?: Boxes };
      return [...partProblems(DIVIDENDS, dividends), ...interestProblems(interest)];
    }
    case "1099-r":
      return retirementProblems(value, year, family, source);
    case "ssa-1099": {
      const { box3 = 0, box4 = 0, box5 = 0 } = boxes;
      return broken([
        [isNear(box5, box3 - box4), "box 5 is not box 3 less box 4"],
        [
          ageIn(personOf(family, source), year) >= 19 || "onRecordOf" in value,
          "a child's benefit is on a parent's record: give onRecordOf",
        ],
      ]);
    }
    case "k-1-1041": {
      const { entityName, isEstate = false } = value as TrustK1FactValue;
      return broken([
        [
          /\bestate\b/i.test(entityName) === isEstate,
          `${entityName}: isEstate is ${isEstate}, and item C names the ${isEstate ? "executor" : "trustee"}`,
        ],
      ]);
    }
    case "1099-k": {
      const { box1a, months } = value as PrintedPayments;
      return broken([
        [
          !months || (months.length === 12 && isNear(sum(...months), box1a)),
          "the twelve months of boxes 5a to 5l do not add up to box 1a",
        ],
      ]);
    }
    case "1099-q": {
      const { box1 = 0, box2 = 0, box3 } = boxes;
      return broken([
        [box3 === undefined || isNear(box1, sum(box2, box3)), "box 1 is not box 2 plus box 3"],
      ]);
    }
    case "1099-g": {
      const of = Number((value as { box3?: string }).box3 ?? 0);
      return broken([
        [
          !boxes.box2 || (of > 0 && of < taxYear),
          `box 3 is ${of || "blank"}: it is the year of the return that gave the refund in box 2`,
        ],
      ]);
    }
    case "1099-b-futures": {
      const { box8 = 0, box9 = 0, box10 = 0, box11 = 0 } = boxes;
      return broken([
        [isNear(box11, box8 - box9 + box10), "box 11 is not box 8 less box 9 plus box 10"],
      ]);
    }
    case "1095-a":
      return policyProblems(value as MarketplaceCoverageFactValue, family);
    case "1099-da":
      return broken([
        [year === "thisYear", "there was no Form 1099-DA for 2024: leave the year out"],
      ]);
    default:
      return [];
  }
}

/* One loan: the balance falls, its first day stays, and a servicer's accounts go on where they ended. */
function mortgageProblems({ form, id, lastYear, thisYear }: Source): string[] {
  if (form !== "1098" || !lastYear || !thisYear) return [];
  type Account = Partial<Record<"escrow" | "principal", { beginning: number; ending: number }>>;
  type Loan = { box2?: number; box3?: string; account?: Account };
  const [before, now] = [lastYear as Loan, thisYear as Loan];
  const goesOn = (part: keyof Account): Rules[number] => {
    const [ended, begins] = [before.account?.[part]?.ending, now.account?.[part]?.beginning];
    return [
      ended === undefined || begins === undefined || ended === begins,
      `${id}-1098: ${part} begins 2025 with ${begins}, and ended 2024 with ${ended}`,
    ];
  };
  return broken([
    [
      before.box3 === now.box3,
      `${id}-1098: box 3 is ${before.box3}, then ${now.box3}: a new loan is a source of its own (id)`,
    ],
    [
      (now.box2 ?? 0) <= (before.box2 ?? Infinity),
      `${id}-1098: the balance in box 2 grew from ${before.box2} to ${now.box2}`,
    ],
    goesOn("escrow"),
    goesOn("principal"),
  ]);
}

/* A year of futures begins with the open contracts that the last one ended with. */
function futuresProblems({ form, id, lastYear, thisYear }: Source): string[] {
  if (form !== "1099-b-futures" || !lastYear || !thisYear) return [];
  const [ended, begins] = [(lastYear as Boxes).box10 ?? 0, (thisYear as Boxes).box9 ?? 0];
  return broken([
    [ended === begins, `${id}-${form}: box 9 of 2025 is ${begins}, and box 10 of 2024 is ${ended}`],
  ]);
}

/** What is wrong with the boxes of the documents: a sentence for each problem. */
export function boxProblems(family: Family): string[] {
  const usual = family.sources.filter(({ options }) => !options.unusual);
  const pages = (["lastYear", "thisYear"] as const).flatMap((year) =>
    familyDocuments({ ...family, sources: usual }, year).flatMap((document) =>
      [
        ...partProblems(PARTS[document.form] ?? [], document.value as Boxes),
        ...belowZero(document),
        ...dateProblems(document),
        ...saleProblems(document.value),
        ...ofItsForm(document, year, family),
      ].map((text) => `${document.taxYear} ${document.file}: ${text}`),
    ),
  );
  return [...pages, ...usual.flatMap(mortgageProblems), ...usual.flatMap(futuresProblems)];
}
