/*
 * The ABP Adjustment on Schedule B line 1, from Form 1099-INT box 11 (bond
 * premium) and box 12 (bond premium on Treasury obligations), and Form 1099-OID
 * box 10, which reads as one of them (incomeForForms.ts). The payer
 * reports the gross interest in box 1 or box 3 when it fills box 11 or 12
 * (irs-1099int-inst-2025::sec::box-11-bond-premium::b01,
 * ::box-12-bond-premium-on-treasury-obligations::b01). A taxpayer who amortizes
 * the premium under section 171 offsets the interest with it
 * (usc-26-2025::sec::s171::e): "Under your last entry on line 1, put a subtotal
 * of all interest listed on line 1. Below this subtotal, enter the amortizable
 * bond premium ... and label this amount “ABP Adjustment.” Subtract this amount
 * from the subtotal, and enter the result on line 2"
 * (irs-pub-550-2025::sec::how-to-report-amortization-taxable::b01;
 * irs-1040sb-inst-2025::sec::line-1::b04). On a taxable bond the offset applies
 * only with the taxpayer's election (usc-26-2025::sec::s171::c-1), so the
 * engine asks for it. Box 13 (tax-exempt bonds) reduces Form 1040 line 2a, not
 * Schedule B.
 */

import {
  BOND_PREMIUM_ELECTION_KEY,
  isInterestFactKey,
  type InterestBoxes,
} from "../../facts/index.js";
import type { OidOnReturn } from "../../incomeForForms.js";
import { boxNotKnown } from "../../incomeInDollars.js";
import { roundDollars, sum } from "../../money.js";
import { factsInCategory, type ResolverInputs } from "../../resolverInputs.js";
import type { PayerAmount } from "./filingInfo.js";

export const ABP_ADJUSTMENT = "ABP Adjustment";

export const PREMIUM_OVER_INTEREST_GAP =
  "A Form 1099-INT or 1099-OID reports more bond premium than interest: the excess is a deduction on Schedule A line 16, limited by the bond's interest and premium of earlier accrual periods (irs-pub-550-2025::sec::how-to-report-amortization-taxable::b01), which the engine does not have.";

/* Box 12's own reason: its excess first reduces the bond's OID (decision schedule-b-1, below). */
export const TREASURY_PREMIUM_GAP =
  "A Form 1099-INT or 1099-OID reports more bond premium on Treasury obligations than all the Treasury interest of that account, OID included. The premium of an inflation-protected bond also reduces its OID (cfr-26-2025::sec::s1.171-3::b), so its Form 1099-OID may be missing, or on file under another account. An excess that is left is limited by the bond's interest of earlier years, which the engine does not have.";

interface InterestForm {
  key: string;
  value: InterestBoxes & { oid?: OidOnReturn };
}

const premiumOf = ({ value }: InterestForm) => sum(value.box11, value.box12);

/* Box 11 offsets the interest of box 1; on a Form 1099-OID, the stated interest and not the OID. */
const overInterest = ({ value }: InterestForm) =>
  sum(value.box11) > sum(value.oid?.statedInterest ?? value.box1);

const accountOf = (form: InterestForm) => form.key.split(".")[1];

/*
 * DECISION (2026-12-23, by the author, schedule-b-1): Treasury premium above the
 * stated interest reduces the account's Treasury OID before any of it is an
 * excess. Pub. 550: "If the amount of your bond premium amortization for an
 * accrual period is more than the qualified stated interest for the period, you
 * can include the difference in Other Itemized Deductions on Schedule A (Form
 * 1040), line 16" (irs-pub-550-2025::sec::how-to-report-amortization-taxable::b01).
 * The regulation for inflation-indexed bonds: "Notwithstanding § 1.171-2(a)(4)
 * ... the excess is treated as a deflation adjustment under § 1.1275-7(f)(1)(i)"
 * (cfr-26-2025::sec::s1.171-3::b), which reduces the bond's OID. The engine
 * follows the regulation, which Pub. 550 names for these bonds
 * (::how-to-figure-amortization::b03): a Treasury bond pays less interest than
 * its premium only when its principal follows inflation.
 *
 * The account's forms are compared together: a payer may put the interest and
 * the premium on Form 1099-INT and the OID on Form 1099-OID. Not compared while
 * a bond's OID is not known; line 2 waits with it.
 */
function overTreasuryInterest(form: InterestForm, forms: InterestForm[]): boolean {
  if (sum(form.value.box12) === 0) return false;
  const account = forms.filter((each) => accountOf(each) === accountOf(form));
  if (account.some(({ value }) => boxNotKnown(value, "box3"))) return false;
  const total = (box: "box3" | "box12") => sum(...account.map(({ value }) => value[box]));
  return total("box12") > total("box3");
}

export interface BondPremium {
  /* The ABP Adjustment row: a negative amount, undefined while the election waits, or a gap. */
  rows: PayerAmount[];
  missingInputs: string[];
  factKeys: string[];
}

export function bondPremium(inputs: ResolverInputs): BondPremium {
  const forms = factsInCategory(inputs, "investment_income").filter((row) =>
    isInterestFactKey(row.key),
  ) as InterestForm[];
  const withPremium = forms.filter((form) => premiumOf(form) > 0);
  const factKeys = withPremium.map((form) => form.key);
  if (withPremium.length === 0) return { rows: [], missingInputs: [], factKeys };
  const election = inputs.factByKey.get(BOND_PREMIUM_ELECTION_KEY);
  const row = (fields: Partial<PayerAmount>): PayerAmount => ({
    payerName: ABP_ADJUSTMENT,
    amount: undefined,
    belowSubtotal: true,
    ...fields,
  });
  if (typeof election !== "boolean") {
    return { rows: [row({})], missingInputs: [BOND_PREMIUM_ELECTION_KEY], factKeys };
  }
  if (!election) return { rows: [], missingInputs: [], factKeys };
  const over = withPremium.some(overInterest);
  if (over || withPremium.some((form) => overTreasuryInterest(form, forms))) {
    const gap = over ? PREMIUM_OVER_INTEREST_GAP : TREASURY_PREMIUM_GAP;
    return { rows: [row({ gap })], missingInputs: [], factKeys };
  }
  const premium = roundDollars(sum(...withPremium.map(premiumOf)));
  return { rows: [row({ amount: -premium })], missingInputs: [], factKeys };
}
