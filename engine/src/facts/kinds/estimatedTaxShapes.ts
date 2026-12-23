/*
 * What each estimated tax fact holds: the payments (Form 1040 line 26, Schedule
 * 3 line 10, Form 540 line 72) and the answers of the penalty forms (Forms 2210
 * and 2210-F, FTB 5805 and 5805F). A form counts an amount it cannot read as
 * none, so a stated payment would leave the return with no word. Two readers of
 * this table stop that: record-tax-facts refuses a value that does not fit, and
 * evaluateScenario lists a saved one as a pending input. A new key of these
 * kinds is one entry here.
 */

import { dayNumber } from "../../federal/2210/dates.js";
import {
  CA_ANNUALIZED_PERIODS,
  CA_ESTIMATED_TAX_PENALTY_KEYS,
  isCaAnnualizedPeriod,
  isCaUnevenWithholding,
  makeCaAnnualizedPeriodFactKey,
  makeCaEstimatedTaxPaymentFactKey,
} from "./caEstimatedTaxPenalty.js";
import { CA_FARMER_ESTIMATED_TAX_KEYS, isCaFarmerWaiver } from "./caFarmerEstimatedTax.js";
import { CA_PAYMENT_KEYS } from "./caPayments.js";
import { isIsoDate } from "./depreciationChecks.js";
import {
  ANNUALIZED_PERIODS,
  ESTIMATED_TAX_KEYS,
  estimatedTaxPaymentOf,
  isAnnualizedPeriod,
  isDatedAmount,
  isWaiverRequest,
  makeAnnualizedPeriodFactKey,
  makeDatedWithholdingFactKey,
  makeEstimatedTaxPaymentFactKey,
} from "./estimatedTax.js";
import { FARMER_ESTIMATED_TAX_KEYS } from "./farmerEstimatedTax.js";

export interface EstimatedTaxFactShape {
  /* The value in words, for the error that asks for it. */
  holds: string;
  fits: (value: unknown) => boolean;
  /*
   * The day in the value. fits() does not check it (isCalendarDay): a payment
   * with a day that cannot be read still counts, and a form that needs the day
   * names the gap.
   */
  dayOf?: (value: unknown) => unknown;
}

/* "YYYY-MM-DD", a day the calendar has. */
export const isCalendarDay = (day: unknown): day is string =>
  isIsoDate(day) && dayNumber(day) !== undefined;

const dateField = (value: unknown) => (value as { date?: unknown }).date;

const AMOUNT: EstimatedTaxFactShape = {
  holds: "a number in dollars, 0 for none",
  fits: (value) => typeof value === "number" && Number.isFinite(value) && value >= 0,
};
const YES_OR_NO: EstimatedTaxFactShape = {
  holds: "true or false",
  fits: (value) => typeof value === "boolean",
};
const DAY: EstimatedTaxFactShape = {
  holds: 'a day, "YYYY-MM-DD"',
  fits: (value) => typeof value === "string",
  dayOf: (value) => value,
};
const DATED_AMOUNT: EstimatedTaxFactShape = {
  holds: '{ date: "YYYY-MM-DD", amount }, the amount a number in dollars',
  fits: isDatedAmount,
  dayOf: dateField,
};
const PAYMENT: EstimatedTaxFactShape = {
  holds:
    '{ date: "YYYY-MM-DD", amount } for one payment, or the amount alone as a number when its day is not known (0 takes a payment back)',
  fits: (value) => estimatedTaxPaymentOf(value) !== undefined,
  dayOf: dateField,
};
const WAIVER: EstimatedTaxFactShape = {
  holds: "{ amount, explanation }",
  fits: isCaFarmerWaiver,
};

const SHAPES: Readonly<Record<string, EstimatedTaxFactShape>> = {
  [ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied]: AMOUNT,
  [ESTIMATED_TAX_KEYS.priorYearOverpaymentPaidOn]: DAY,
  [ESTIMATED_TAX_KEYS.extensionPayment]: AMOUNT,
  [ESTIMATED_TAX_KEYS.waiverRequest]: { holds: '"entire" or "part"', fits: isWaiverRequest },
  [ESTIMATED_TAX_KEYS.waiverAmount]: AMOUNT,
  [ESTIMATED_TAX_KEYS.returnFiledAndPaidOn]: DAY,
  ...Object.fromEntries(
    ANNUALIZED_PERIODS.map((period) => [
      makeAnnualizedPeriodFactKey(period),
      { holds: "{ adjustedGrossIncome, … }, each a number", fits: isAnnualizedPeriod },
    ]),
  ),
  [FARMER_ESTIMATED_TAX_KEYS.filedAndPaidByMarch2]: YES_OR_NO,
  [FARMER_ESTIMATED_TAX_KEYS.underpaymentPaidOn]: DAY,
  [FARMER_ESTIMATED_TAX_KEYS.section1062NetTaxLiability]: AMOUNT,
  [FARMER_ESTIMATED_TAX_KEYS.section1062IncomeDate]: DAY,
  [FARMER_ESTIMATED_TAX_KEYS.underpaymentDueToDisaster]: YES_OR_NO,
  [CA_PAYMENT_KEYS.estimatedTax]: AMOUNT,
  [CA_PAYMENT_KEYS.priorYearOverpaymentApplied]: AMOUNT,
  [CA_PAYMENT_KEYS.extensionPayment]: AMOUNT,
  [CA_PAYMENT_KEYS.k1EstimatedTax]: AMOUNT,
  [CA_ESTIMATED_TAX_PENALTY_KEYS.waiver]: WAIVER,
  [CA_ESTIMATED_TAX_PENALTY_KEYS.unevenWithholding]: {
    holds: "{ april15, june15, september15, january15 }, each a number in dollars",
    fits: isCaUnevenWithholding,
  },
  [CA_ESTIMATED_TAX_PENALTY_KEYS.underpaymentPaidOn]: DAY,
  [CA_ESTIMATED_TAX_PENALTY_KEYS.filedAndPaidBeforeFebruary1]: YES_OR_NO,
  ...Object.fromEntries(
    CA_ANNUALIZED_PERIODS.map((period) => [
      makeCaAnnualizedPeriodFactKey(period),
      { holds: "{ californiaAgi, federalAgi, … }, each a number", fits: isCaAnnualizedPeriod },
    ]),
  ),
  [CA_FARMER_ESTIMATED_TAX_KEYS.estimatedTaxByJanuary15]: AMOUNT,
  [CA_FARMER_ESTIMATED_TAX_KEYS.filedAndPaidByMarch2]: YES_OR_NO,
  [CA_FARMER_ESTIMATED_TAX_KEYS.underpaymentPaidOn]: DAY,
  [CA_FARMER_ESTIMATED_TAX_KEYS.waiver]: WAIVER,
};

/* One fact for each payment or day: the key is the prefix and a slug. */
const SHAPES_BY_PREFIX: ReadonlyArray<[string, EstimatedTaxFactShape]> = [
  [makeEstimatedTaxPaymentFactKey(""), PAYMENT],
  [makeDatedWithholdingFactKey(""), DATED_AMOUNT],
  [makeCaEstimatedTaxPaymentFactKey(""), DATED_AMOUNT],
];

/* What the fact with this key holds; undefined for a key that no form reads here. */
export function estimatedTaxFactShape(key: string): EstimatedTaxFactShape | undefined {
  if (Object.hasOwn(SHAPES, key)) return SHAPES[key];
  return SHAPES_BY_PREFIX.find(
    ([prefix]) => key.startsWith(prefix) && key.length > prefix.length,
  )?.[1];
}

/* A stated estimated tax fact whose value no form can read. */
export const isUnreadableEstimatedTaxFact = (fact: { key: string; value: unknown }): boolean =>
  estimatedTaxFactShape(fact.key)?.fits(fact.value) === false;

const familyOf = (key: string) => key.split(".")[0];
const ALL_KEYS = [...SHAPES_BY_PREFIX.map(([prefix]) => `${prefix}<slug>`), ...Object.keys(SHAPES)];

/* Every key that starts with the same word as this one ("estimated_tax", "ca_payments"); none for any other fact. */
export const estimatedTaxKeysLike = (key: string): string[] =>
  ALL_KEYS.filter((known) => familyOf(known) === familyOf(key));
