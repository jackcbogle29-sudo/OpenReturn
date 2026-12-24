/*
 * The boxes of an ordinary W-2 that follow from the pay: wages after the
 * deductions, Social Security, Medicare and California SDI. A recipe adds the
 * income tax withheld (boxes 2 and 17), which depends on the person's W-4. The
 * gross pay (`earnings`) is for the stacked layout alone.
 */

import { roundToPlaces } from "../../../src/money.js";
import type { WageBox } from "../documents/printedW2.js";
import type { ByYear } from "./family.js";
import type { Year } from "./familyDocuments.js";

/** Rates and caps of each year: SSA's wage base, and EDD's SDI rate, which has no cap since 2024. */
export const PAYROLL: ByYear<{ socialSecurityCap: number; sdi: number }> = {
  lastYear: { socialSecurityCap: 168_600, sdi: 0.011 },
  thisYear: { socialSecurityCap: 176_100, sdi: 0.012 },
};
const MEDICARE_EXTRA_OVER = 200_000;
const IN_ALL: WageBox[] = ["box1", "box3", "box5", "box16"];

export const socialSecurityTax = (box3: number): number => roundToPlaces(box3 * 0.062, 2);
export const medicareTax = (box5: number): number =>
  roundToPlaces(box5 * 0.0145 + Math.max(0, box5 - MEDICARE_EXTRA_OVER) * 0.009, 2);

export interface Pay {
  /** Before any deduction. */
  gross: number;
  /** Health, dental and other cafeteria plan deductions: in no wage box. */
  pretax?: number;
  /** To a 401(k), box 12 code D: in boxes 3 and 5, not in 1. */
  deferred?: number;
  /** What the health plan cost, the employer's part included: box 12 code DD. */
  healthPlanCost?: number;
  state?: string;
}

export function pay(year: Year, { gross, pretax = 0, deferred = 0, healthPlanCost, state }: Pay) {
  const { socialSecurityCap, sdi } = PAYROLL[year];
  const box5 = roundToPlaces(gross - pretax, 2);
  const box3 = Math.min(box5, socialSecurityCap);
  const box1 = roundToPlaces(box5 - deferred, 2);
  const box12 = [
    { code: "D", amount: deferred },
    { code: "DD", amount: healthPlanCost ?? 0 },
  ].filter(({ amount }) => amount > 0);
  return {
    box1,
    box3,
    box4: socialSecurityTax(box3),
    box5,
    box6: medicareTax(box5),
    ...(box12.length > 0 && { box12 }),
    ...(deferred > 0 && { box13: { retirementPlan: true } }),
    ...(state === "CA" && {
      box14: [{ label: "CASDI", amount: roundToPlaces(box5 * sdi, 2) }],
    }),
    ...(state && { box15: state, box16: box1 }),
    earnings: {
      grossPay: gross,
      less: pretax > 0 ? [{ label: "Deductions before tax", amount: pretax, boxes: IN_ALL }] : [],
    },
  };
}
