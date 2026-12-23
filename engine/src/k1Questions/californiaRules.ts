/*
 * The amounts of the California Schedule K-1 (565, 568, 100S or 541), asked
 * together: they are on one paper. Each one is asked when the federal K-1
 * sends an amount to its line (state/ca/k1California.ts and
 * passThrough/README.md, "California takes its own amounts").
 */

import type { K1Form } from "../facts/index.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import type { CaliforniaK1Field } from "../state/ca/k1California.js";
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
const GAINS: LineOf = { "1065": "8 and 9", "8865": "8 and 9", "1120-S": "7 and 8", "1041": "3" };

interface CaliforniaAmount {
  field: CaliforniaK1Field;
  /* The federal routes whose K-1 amounts California can take differently. */
  routes: ReadonlyArray<string>;
  text: (form: K1Form) => string;
}

/* `schedule_e_part_i` is the route of K-1 royalties. */
const AMOUNTS: ReadonlyArray<CaliforniaAmount> = [
  {
    field: "californiaScheduleEAdjustment",
    routes: ["schedule_e_part_i", "schedule_e_part_ii", "schedule_e_part_iii"],
    text: () =>
      "column (c) of each line for business income, rental income, guaranteed payments and royalties",
  },
  {
    field: "californiaInterestAdjustment",
    routes: ["interest_list"],
    text: (form) => `column (c) of line ${INTEREST[form]}, interest`,
  },
  {
    field: "californiaTaxExemptInterestAdjustment",
    routes: ["form_1040_line_2a"],
    text: () => "how much of the tax-exempt interest is from bonds of other states",
  },
  {
    field: "californiaDividendAdjustment",
    routes: ["dividend_list"],
    text: (form) => `column (c) of line ${DIVIDENDS[form]}, dividends`,
  },
  {
    field: "californiaCapitalGain",
    routes: ["schedule_d_line_5", "schedule_d_line_12"],
    text: (form) => `column (d) of line ${GAINS[form]}, capital gains`,
  },
  {
    field: "californiaCapitalLossCarryover",
    routes: ["schedule_d_line_5_carryover", "schedule_d_line_12_carryover"],
    text: () => "column (d) of line 11b, the capital loss carryover",
  },
];

const amountsMissing = ({ entity, holding }: K1Case) =>
  AMOUNTS.filter(
    ({ field, routes }) =>
      holding[field] === undefined &&
      routes.some((route) =>
        itemsWithRoute(entity, route as Route).some((item) => (item.amount ?? 0) !== 0),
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
      text: `California has its own Schedule K-1 for this (${PAPER[form]}). Can you upload it, or read me ${listed(missing.map(({ text }) => text(form)))}? Read each amount as printed, with its minus sign; a blank is 0. If you got no such form, ask ${entityWord(k1)} what California counts differently, and say 0 only when it says that nothing is different.`,
    },
  ];
};
