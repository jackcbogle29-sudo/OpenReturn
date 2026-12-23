/*
 * The amounts of the California Schedule K-1 (565, 568, 100S or 541), asked
 * together: they are on one paper. Each one is asked when the federal K-1
 * sends an amount to its line (state/ca/k1California.ts and
 * passThrough/README.md, "California takes its own amounts").
 */

import type { K1Form, K1HoldingFactValue } from "../facts/index.js";
import type { ItemType } from "../federal/passThrough/itemTypes.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import { SCHEDULE_E_ROUTES } from "../state/ca/k1California.js";
import { entityWord, holdingKeyOf, listed, type K1Case, type QuestionRule } from "./rule.js";

const PAPER: Readonly<Record<K1Form, string>> = {
  "1065": "Form 565 or 568",
  "8865": "Form 565",
  "1120-S": "Form 100S",
  "1041": "Form 541",
};

type LineOf = Readonly<Record<K1Form, string>>;

/* ca-565-sched-k1-inst-2025, ca-568-sched-k1-inst-2025, ca-100s-sched-k1-inst-2025 and ca-541-sched-k1-inst-2025, by line. */
const INTEREST: LineOf = { "1065": "5", "8865": "5", "1120-S": "4", "1041": "1" };
const DIVIDENDS: LineOf = { "1065": "6", "8865": "6", "1120-S": "5", "1041": "2" };
const GAINS: LineOf = {
  "1065": "lines 8 and 9",
  "8865": "lines 8 and 9",
  "1120-S": "lines 7 and 8",
  "1041": "line 3",
};

interface CaliforniaAmount {
  field: Extract<keyof K1HoldingFactValue, `california${string}`>;
  /* The federal routes whose K-1 amounts California can take differently. */
  routes: ReadonlyArray<string>;
  text: (k1: K1Case) => string;
}

/* The K-1's own items on Schedule E, in plain words: "business income and section 179 deduction". */
const PLAIN: Readonly<Partial<Record<ItemType, string>>> = {
  ordinary_business_income: "business income",
  net_rental_real_estate_income: "rental income",
  other_net_rental_income: "rental income",
};
const scheduleEItems = ({ entity }: K1Case) =>
  listed(
    SCHEDULE_E_ROUTES.flatMap((route) => itemsWithRoute(entity, route as Route)).map(
      ({ type }) => PLAIN[type] ?? type.replaceAll("_", " "),
    ),
  );

/* `schedule_e_part_i` is the route of K-1 royalties, `form_4797_line_2` of section 1231 gains. */
const AMOUNTS: ReadonlyArray<CaliforniaAmount> = [
  {
    field: "californiaScheduleEAdjustment",
    routes: SCHEDULE_E_ROUTES,
    text: (k1) => `column (c) of the line for ${scheduleEItems(k1)}`,
  },
  {
    field: "californiaInterestAdjustment",
    routes: ["interest_list"],
    text: ({ entity }) => `column (c) of line ${INTEREST[entity.form]}, interest`,
  },
  {
    field: "californiaTaxExemptInterestAdjustment",
    routes: ["form_1040_line_2a"],
    text: () => "how much of the tax-exempt interest is from bonds of other states",
  },
  {
    field: "californiaDividendAdjustment",
    routes: ["dividend_list"],
    text: ({ entity }) => `column (c) of line ${DIVIDENDS[entity.form]}, dividends`,
  },
  {
    field: "californiaCapitalGain",
    routes: ["schedule_d_line_5", "schedule_d_line_12"],
    text: ({ entity }) => `column (d) of ${GAINS[entity.form]}, capital gains`,
  },
  {
    field: "californiaSection1231Gain",
    routes: ["form_4797_line_2"],
    text: ({ entity }) =>
      `column (d) of ${entity.form === "1120-S" ? "line 9" : "lines 10a and 10b"}, gains and losses on business property (section 1231)`,
  },
  {
    field: "californiaCapitalLossCarryover",
    routes: ["schedule_d_line_5_carryover", "schedule_d_line_12_carryover"],
    text: () => "column (d) of line 11b, the capital loss carryover",
  },
];

/* Schedule CA line 5 is a gap while FTB 3801 files, whatever column (c) says (schedule-ca/answerLines.ts). */
const isUnread = ({ files }: K1Case, field: CaliforniaAmount["field"]) =>
  field === "californiaScheduleEAdjustment" && files("form-3801");

const amountsMissing = (k1: K1Case) =>
  AMOUNTS.filter(
    ({ field, routes }) =>
      k1.holding[field] === undefined &&
      !isUnread(k1, field) &&
      routes.some((route) =>
        itemsWithRoute(k1.entity, route as Route).some((item) => (item.amount ?? 0) !== 0),
      ),
  );

/* One rule for each set of missing amounts, so that the question names only what this K-1 needs. */
export const californiaRule = (k1: K1Case): QuestionRule[] => {
  const missing = k1.california ? amountsMissing(k1) : [];
  if (missing.length === 0) return [];
  const { form } = k1.entity;
  return [
    {
      fields: missing.map(({ field }) => field),
      factKey: holdingKeyOf,
      open: () => true,
      whenStopped: true,
      text: `California has its own Schedule K-1 for this (${PAPER[form]}). Can you upload it, or read me these: ${missing.map(({ text }) => text(k1)).join("; ")}. Read each amount as printed, with its minus sign; a blank is 0. If you got no such form, ask ${entityWord(k1)} what California counts differently, and say 0 only when it says that nothing is different.`,
    },
  ];
};
