/*
 * The amounts of the California Schedule K-1 (565, 568, 100S or 541), asked
 * together: they are on one paper. Each one is asked when the federal K-1
 * sends an amount to its line (state/ca/k1California.ts and
 * passThrough/README.md, "California takes its own amounts").
 */

import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_AMT_CALIFORNIA_ADJUSTMENT_KEYS,
  CA_AMT_CALIFORNIA_KEYS,
  CA_AMT_KEYS,
  californiaBasisKeyOf,
  makeCaPassiveCarryoverKey,
  type CaAmtCaliforniaAdjustmentName,
  type K1Form,
  type K1HoldingFactValue,
  type TradeFactValue,
} from "../facts/index.js";
import { roleOf, type ItemType } from "../federal/passThrough/itemTypes.js";
import { partnerDebtsOf } from "../federal/passThrough/partnerBasis.js";
import { isPubliclyTraded } from "../federal/passThrough/publiclyTraded.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import { priceCountsDebts, saleBasisDifference } from "../federal/passThrough/saleBasis.js";
import { formatDollars, sum } from "../money.js";
import { SCHEDULE_E_ROUTES } from "../state/ca/k1California.js";
import { californiaAmtLine } from "../state/ca/schedule-p/k1Adjustments.js";
import { businessIncome } from "./returnRules.js";
import {
  amountsOf,
  entityWord,
  holdingKeyOf,
  isTrust,
  itemsOnRoute,
  listed,
  placeOf,
  type CountedAnswer,
  type Counts,
  type HeldK1,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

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

/*
 * A gain that only the statement names is on another line, by its federal box
 * (ca-565-sched-k1-inst-2025::sec::line-11a-other-portfolio-income-loss::b01,
 * ::line-11b-and-line-11c-total-other-income-and-total-other-loss::b01;
 * ca-100s-sched-k1-inst-2025::sec::line-10b-other-income-loss::b03,
 * ::line-17d-other-information::b01).
 */
const STATEMENT_LINE: Readonly<Record<string, string>> = {
  "10": "line 10a or 10b",
  "11": "line 11a, 11b or 11c",
  "17": "line 17d",
  "20": "line 20c",
};
const CAPITAL_GAIN_ROUTES: ReadonlyArray<Route> = ["schedule_d_line_5", "schedule_d_line_12"];
const statementGains = ({ entity }: K1Case) =>
  CAPITAL_GAIN_ROUTES.flatMap((route) => itemsWithRoute(entity, route))
    .filter(({ box }) => box in STATEMENT_LINE)
    .map((item) => `${STATEMENT_LINE[item.box]}, the capital gain in ${placeOf(item)}`);

interface CaliforniaAmount {
  field: Extract<keyof K1HoldingFactValue, `california${string}`>;
  /* The federal routes whose K-1 amounts California can take differently. */
  routes: ReadonlyArray<Route>;
  /* California's own amount, column (d), and not its difference from the federal one, column (c). */
  whole?: true;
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
    SCHEDULE_E_ROUTES.flatMap((route) => itemsWithRoute(entity, route)).map(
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
    text: () =>
      "how much of the tax-exempt interest is from bonds of other states (if column (c) of the interest line includes it, leave it out there, so that it counts once)",
  },
  {
    field: "californiaDividendAdjustment",
    routes: ["dividend_list"],
    text: ({ entity }) => `column (c) of line ${DIVIDENDS[entity.form]}, dividends`,
  },
  {
    field: "californiaCapitalGain",
    routes: CAPITAL_GAIN_ROUTES,
    whole: true,
    text: (k1) => {
      const others = statementGains(k1);
      const lines = `column (d) of ${GAINS[k1.entity.form]}, capital gains`;
      return others.length === 0 ? lines : `${lines}, and of ${listed(others)} of the federal K-1`;
    },
  },
  {
    field: "californiaSection1231Gain",
    routes: ["form_4797_line_2"],
    whole: true,
    text: ({ entity }) =>
      `column (d) of ${entity.form === "1120-S" ? "line 9" : "lines 10a and 10b"}, gains and losses on business property (section 1231)`,
  },
  {
    field: "californiaCapitalLossCarryover",
    routes: ["schedule_d_line_5_carryover", "schedule_d_line_12_carryover"],
    whole: true,
    text: () => "column (d) of line 11b, the capital loss carryover",
  },
];

const amountsMissing = (k1: K1Case) =>
  AMOUNTS.filter(
    ({ field, routes }) =>
      k1.holding[field] === undefined &&
      routes.some((route) =>
        itemsWithRoute(k1.entity, route).some((item) => (item.amount ?? 0) !== 0),
      ),
  );

/* An amended federal K-1 comes with an amended California one: each amount is about the boxes on its routes. */
export const CALIFORNIA_K1_ANSWERS: ReadonlyArray<CountedAnswer> = AMOUNTS.map(
  ({ field, routes }) => ({
    keys: (k1) => [holdingKeyOf(k1)],
    fields: [field],
    counts: itemsOnRoute(...routes),
  }),
);

/* The answer when California counts nothing differently: its own amount of a gain is then the federal one, not 0. */
function whenNothingDiffers(missing: ReadonlyArray<CaliforniaAmount>): string {
  const whole = missing.filter((each) => each.whole === true).length;
  if (whole === 0) return "the answer is 0";
  if (whole === missing.length) return "the answer is the federal amount";
  return "column (d) is the federal amount, and the rest is 0";
}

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
      text: `California has its own Schedule K-1 for this (${PAPER[form]}). Can you upload it, or read me these: ${missing.map(({ text }) => text(k1)).join("; ")}. Read each amount as printed, with its minus sign; a blank is 0. If you got no such form, ask ${entityWord(k1)} what California counts differently. Only if it says that nothing is different, ${whenNothingDiffers(missing)}.`,
    },
  ];
};

/* The recorded sales of the interest whose California basis nobody has stated (state/ca/k1SaleBasis.ts). */
const salesWithoutBasis = (k1: K1Case) =>
  (k1.holding.dispositionSaleKeys ?? []).filter(
    (key) => k1.valueOf(californiaBasisKeyOf(key)) === undefined,
  );

const nextSale = (k1: K1Case) => salesWithoutBasis(k1)[0] ?? "";

/*
 * What this year's California Schedule K-1 adds to the federal basis: income that
 * California counts differently moves the basis by the difference. The
 * tax-exempt interest is in both bases.
 */
function thisYearsDifference({ entity, holding }: K1Case): number {
  const federal = (...routes: Route[]) =>
    sum(...routes.flatMap((route) => itemsWithRoute(entity, route)).map(({ amount }) => amount));
  const own = (california: number | undefined, printed: number) =>
    california === undefined ? 0 : sum(california, -printed);
  return sum(
    holding.californiaScheduleEAdjustment,
    holding.californiaInterestAdjustment,
    holding.californiaDividendAdjustment,
    own(holding.californiaCapitalGain, federal("schedule_d_line_5", "schedule_d_line_12")),
    own(holding.californiaSection1231Gain, federal("form_4797_line_2")),
  );
}

/*
 * A difference in losses still carried can come from the year of deduction
 * alone. Only the loss when it arose changed basis (usc-26-2025::sec::s705::a-2).
 */
function carriedLossDifference(k1: K1Case): number {
  const california = k1.valueOf(carriedLossKeyOf(k1));
  const federal = k1.holding.carriedLosses?.passive ?? 0;
  return typeof california === "number" ? sum(california, -federal) : 0;
}

/*
 * What moves an owner's basis: income, deductions, distributions and credits
 * taken back, and the federal basis of the sale, from which California's differs.
 */
const basisItems: Counts = ({ entity, holding, californiaPassiveLoss }) => [
  ...amountsOf(
    entity.items.filter(({ type }) => !["subset", "information", "payment"].includes(roleOf(type))),
  ),
  holding.dispositionSaleKeys,
  entity.dispositionSaleBases,
  holding.californiaScheduleEAdjustment,
  holding.californiaInterestAdjustment,
  holding.californiaDividendAdjustment,
  holding.californiaCapitalGain,
  holding.californiaSection1231Gain,
  holding.carriedLosses?.passive,
  californiaPassiveLoss,
];

/* The federal basis of one of the sales, as Form 8949 uses it. */
const federalBasisOf = ({ entity, holding }: K1Case, saleKey: string) =>
  entity.dispositionSaleBases?.[[...new Set(holding.dispositionSaleKeys)].indexOf(saleKey)];

/*
 * The price is the same on both returns, so California's basis has the partner's share of
 * the debts in it, or leaves it out, as the federal one does (saleBasis.ts). A sales
 * schedule leaves it out.
 */
function withTheDebts({ entity, holding }: K1Case): string {
  const debts = partnerDebtsOf(entity)?.end ?? 0;
  if (debts === 0) return "";
  const whole = `your $${formatDollars(debts)} share of the partnership's debts`;
  const share = holding.dispositionSaleKeys?.length === 1 ? whole : `this part's piece of ${whole}`;
  return priceCountsDebts(entity)
    ? ` Give it with ${share} in it, because the price has it: a sales schedule leaves it out, so add it to the schedule's number.`
    : ` Give it without ${share}, because the price leaves it out.`;
}

/* The basis when nothing else differed before this year; with one sale of the whole interest the engine has both amounts, and several purchases share the difference. */
function basisWithWhatDiffers(k1: K1Case): string {
  const { holding } = k1;
  const federal = federalBasisOf(k1, nextSale(k1));
  const known = federal === undefined ? "" : `The federal basis is $${formatDollars(federal)}. `;
  const thisYear = thisYearsDifference(k1);
  const carried = carriedLossDifference(k1);
  if (thisYear === 0 && carried === 0)
    return `${known}If California never counted anything differently, its basis is the same.`;
  const whole = holding.disposedOfEntirely === true && holding.dispositionSaleKeys?.length === 1;
  if (!whole || federal === undefined)
    return `${known}Check this part's California basis from your records. A difference in suspended losses alone does not change basis.`;
  const earlier =
    carried === 0
      ? ""
      : ` A difference in suspended losses alone does not change basis. With no other earlier differences, it would be $${formatDollars(sum(federal, thisYear, -carried))} only if California counted $${formatDollars(Math.abs(carried))} ${carried > 0 ? "more" : "less"} loss when it arose.`;
  const california = formatDollars(sum(federal, thisYear));
  return `${known}If California counted nothing differently in the years before 2025, its basis is $${california} with this year's amounts.${earlier}`;
}

/* Asked last: the federal basis of the sale is settled, and the California amounts of this year and its carried loss are read. */
export const CALIFORNIA_SALE_BASIS_RULE: QuestionRule = {
  fields: ["whole_fact"],
  factKey: (k1) => californiaBasisKeyOf(nextSale(k1)),
  counted: {
    keys: ({ holding }) => (holding.dispositionSaleKeys ?? []).map(californiaBasisKeyOf),
    counts: basisItems,
  },
  open: (k1) =>
    k1.california &&
    !isTrust(k1) &&
    salesWithoutBasis(k1).length > 0 &&
    amountsMissing(k1).length === 0 &&
    saleBasisDifference(k1.entity) === undefined &&
    !k1.waits(carriedLossKeyOf(k1)),
  text: (k1) => {
    const { dateAcquired } = (k1.valueOf(nextSale(k1)) ?? {}) as Partial<TradeFactValue>;
    const several = (k1.holding.dispositionSaleKeys?.length ?? 0) > 1;
    const which = several && dateAcquired ? `the part that you got on ${dateAcquired}` : "it";
    return `California figures the gain on your sale with its own tax basis, which moves with the income and losses that California counted in all the years. What was your California basis in ${which} on the day of the sale? If it differs from the federal basis, please confirm it from the state column of your sales schedule or your California records.${withTheDebts(k1)} ${basisWithWhatDiffers(k1)}`;
  },
};

/*
 * California's own passive loss carried from last year, FTB 3801 Parts IV and V
 * column (c) (facts/kinds/caPassiveCarryover.ts). A publicly traded partnership is on
 * no part of that form (3801/californiaK1s.ts), so no line of last year's shows it.
 */
const carriedLossKeyOf = ({ entity }: K1Case) => makeCaPassiveCarryoverKey(entity.key);

export const CALIFORNIA_CARRIED_LOSS_RULE: QuestionRule = {
  fields: ["whole_fact"],
  factKey: carriedLossKeyOf,
  open: (k1) => k1.valueOf(carriedLossKeyOf(k1)) === undefined,
  text: ({ entity }) =>
    `California keeps its own count of the losses from this K-1 that you could not deduct in earlier years, and it can differ from the federal one. How much was left at the end of 2024? ${
      isPubliclyTraded(entity)
        ? "Look in last year's California papers, or in your tax program, for the loss carried over for this partnership"
        : "It is in column (c) of Part VII of last year's California form FTB 3801, on the line for this K-1"
    }. If you had no such loss, or did not own this then, the answer is 0.`,
};

/*
 * California's own minimum tax (Schedule P (540) and (540NR)): a line of the whole
 * return, so each one is asked once with the total of every K-1. What a line counts
 * of a K-1 says when the answer is out of date.
 */
const ofScheduleP = (
  key: string,
  counts: Counts,
  text: QuestionRule["text"],
  open: QuestionRule["open"] = () => true,
): QuestionRule => ({
  fields: ["whole_fact"],
  factKey: () => key,
  open: (k1) => counts(k1).length > 0 && open(k1),
  counted: { keys: () => [key], counts },
  text,
});

/*
 * The income of an owner's businesses, which no other question or paper says: a
 * qualified taxpayer leaves it out of Part I (line 17) and Part II (line 27) of
 * Schedule P (540NR), which waits for it (schedule-p-540nr/returnAnswers.ts).
 */
const { amtiExclusion } = CA_AMT_KEYS;
const incomeOfBusinesses: Counts = (k1) =>
  isTrust(k1) ? [] : [holdingKeyOf(k1), ...businessIncome(k1)];
const EXCLUSION_RULES: ReadonlyArray<QuestionRule> = [
  ofScheduleP(
    amtiExclusion,
    incomeOfBusinesses,
    "California has a minimum tax of its own, and an owner of small businesses leaves the income of those businesses out of it. What are the 2025 sales of all your businesses in total, with your share of the sales of every partnership and S corporation? If that is $1 million or more, nothing else is needed. If it is less: how much of your taxable income for 2025 comes from all of these businesses, a loss as a negative amount? A K-1's statement or the business can tell you your share of its sales.",
  ),
  ofScheduleP(
    CA_AMT_CALIFORNIA_KEYS.amtiExclusionBusinessIncome,
    incomeOfBusinesses,
    "You did not live in California for the whole year. Of the taxable income from all your businesses that you gave me for California's minimum tax, how much is from California, or from the time when you lived there? Give a loss as a negative amount; 0 if none.",
  ),
];

/* A line of Part I (state/ca/schedule-p/k1Adjustments.ts), and California's part of it on Part II line 29 of Schedule P (540NR). */
const ofAmtLine = (
  line: CaAmtCaliforniaAdjustmentName,
  what: string,
  text: QuestionRule["text"],
  open: QuestionRule["open"] = () => true,
): QuestionRule[] => {
  const counts: Counts = ({ entity }) =>
    amountsOf(entity.items.filter((item) => californiaAmtLine(entity, item) === line));
  return [
    ofScheduleP(
      CA_AMT_ADJUSTMENT_KEYS[line],
      counts,
      text,
      // Whether the owner works in the business decides the line: that comes first.
      (k1) =>
        !(k1.holding.materiallyParticipated === undefined && k1.waits(holdingKeyOf(k1))) &&
        open(k1),
    ),
    ofScheduleP(
      CA_AMT_CALIFORNIA_ADJUSTMENT_KEYS[line],
      counts,
      `For California's minimum tax you gave me an amount for ${what}. You did not live in California for the whole year: how much of that belongs to income from California, or from the time when you lived there? Give it with the same sign; 0 if none.`,
    ),
  ];
};

/* A fund that trades is not passive, whoever works in it (k1Holding.ts businessIsPassive). */
const trades = ({ holding }: HeldK1) => holding.tradesFinancialInstruments === true;
const WITH_TRADERS = " and every fund that trades";
const WITHOUT_TRADERS = ", but no fund that trades";

/* ca-540-sched-p-inst-2025::sec::g-alternative-minimum-taxable-income-amti-exclusion::b01 to ::b04. */
const ofBusinesses = (
  line: CaAmtCaliforniaAdjustmentName,
  what: string,
  places: string,
  which: string,
  whenOneTrades = "",
) =>
  ofAmtLine(
    line,
    what,
    ({ onReturn }) =>
      `California has a minimum tax of its own, and an owner of small businesses leaves this part out. Is your share of the 2025 sales of all your businesses, with every partnership and S corporation, under $1 million in total? Then the answer is 0. If not, what does column (d) of the California Schedule K-1 say on ${places}? Give the total for ${which}${onReturn.some(trades) ? whenOneTrades : ""}, with any such amount of your own; a blank is 0.`,
    // The sales of the businesses can make it needless.
    (k1) => !k1.waits(amtiExclusion),
  );

export const CALIFORNIA_AMT_RULES: ReadonlyArray<QuestionRule> = [
  ...EXCLUSION_RULES,
  ...ofAmtLine(
    "estateOrTrustBeneficiary",
    "your trusts and estates",
    "The K-1 has an amount for the minimum tax, and California counts its own. What does the California Schedule K-1 (Form 541) say on line 12a, column (d)? Give the total of every trust and estate; a blank is 0.",
  ),
  ...ofBusinesses(
    "postDepreciation",
    "the depreciation of the businesses you work in",
    "line 17a (Form 565 or 568) or line 15a (Form 100S)",
    "every business you work in",
    WITH_TRADERS,
  ),
  ...ofBusinesses(
    "adjustedGainOrLoss",
    "the gain or loss on business property",
    "line 17b (Form 565 or 568) or line 15b (Form 100S)",
    "every K-1",
  ),
  ...ofBusinesses(
    "depletion",
    "the depletion of the businesses you work in",
    "line 17c (Form 565 or 568) or line 15c (Form 100S)",
    "every business you work in",
    WITH_TRADERS,
  ),
  ...ofBusinesses(
    "passiveActivities",
    "the businesses you do not work in",
    "lines 17a and 17c (Form 565 or 568) or lines 15a and 15c (Form 100S)",
    "every business you do not work in",
    WITHOUT_TRADERS,
  ),
];
