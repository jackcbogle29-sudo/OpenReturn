/*
 * The tax of 2024 on a taxable income, to hold a typed line 16 of Form 1040 and
 * line 31 of Form 540 against: Rev. Proc. 2023-34, sections 3.01 and 3.03, and
 * the FTB's 2024 tax rate schedules. No amount of a family comes from here.
 */

import { roundDollars } from "../../../src/money.js";
import type { FilingStatus } from "../../../src/values.js";

const RATES = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
/* Where each rate ends, then where the 0% and the 15% rate on long-term gains end. */
const SINGLE = {
  ends: [11_600, 47_150, 100_525, 191_950, 243_725, 609_350],
  gains: [47_025, 518_900],
};
const JOINT = {
  ends: [23_200, 94_300, 201_050, 383_900, 487_450, 731_200],
  gains: [94_050, 583_750],
};
const FEDERAL: Record<FilingStatus, typeof SINGLE> = {
  single: SINGLE,
  married_filing_jointly: JOINT,
  qualifying_surviving_spouse: JOINT,
  married_filing_separately: {
    ends: [...SINGLE.ends.slice(0, 5), 365_600],
    gains: [47_025, 291_850],
  },
  head_of_household: {
    ends: [16_550, 63_100, 100_500, 191_950, 243_700, 609_350],
    gains: [63_000, 551_350],
  },
};

const CA_RATES = [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123];
const CA_SINGLE = [10_756, 25_499, 40_245, 55_866, 70_606, 360_659, 432_787, 721_314];
const CA_JOINT = CA_SINGLE.map((end) => end * 2);
const CA_HEAD = [21_527, 51_000, 65_744, 81_364, 96_107, 490_493, 588_593, 980_987];

const onSchedule = (income: number, rates: number[], ends: number[]): number =>
  rates.reduce((tax, rate, index) => {
    const from = ends[index - 1] ?? 0;
    return tax + rate * Math.max(0, Math.min(income, ends[index] ?? Infinity) - from);
  }, 0);

/* Below $100,000 the Tax Table gives the tax on the middle of a $50 step ($25 below $3,000). */
function ordinaryTax(income: number, status: FilingStatus): number {
  const step = income < 3000 ? 25 : 50;
  const taxed = income >= 100_000 ? income : Math.floor(income / step) * step + step / 2;
  return income <= 0 ? 0 : roundDollars(onSchedule(taxed, RATES, FEDERAL[status].ends));
}

/** Form 1040 line 16: the Tax Table, or the Qualified Dividends and Capital Gain Tax Worksheet. */
export function federalTax2024(income: number, gains: number, status: FilingStatus): number {
  const [noTax = 0, middle = 0] = FEDERAL[status].gains;
  const preferred = Math.min(income, Math.max(0, gains));
  const ordinary = income - preferred;
  const atZero = Math.min(income, noTax) - Math.min(ordinary, noTax);
  const atMiddle = Math.min(
    preferred - atZero,
    Math.max(0, Math.min(income, middle) - ordinary - atZero),
  );
  const onGains = 0.15 * atMiddle + 0.2 * (preferred - atZero - atMiddle);
  return Math.min(
    ordinaryTax(income, status),
    ordinaryTax(ordinary, status) + roundDollars(onGains),
  );
}

/** Form 540 line 31, without the $100 steps of the FTB's table. */
export function californiaTax2024(income: number, status: FilingStatus): number {
  const isJoint = status === "married_filing_jointly" || status === "qualifying_surviving_spouse";
  const ends = isJoint ? CA_JOINT : status === "head_of_household" ? CA_HEAD : CA_SINGLE;
  return onSchedule(income, CA_RATES, ends);
}
