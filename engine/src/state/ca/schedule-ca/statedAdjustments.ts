/*
 * The Schedule CA (540) answers the taxpayer states (facts/kinds/caScheduleCaAdjustments.ts,
 * the line 19 and 20 amounts of caMiscellaneousDeductions.ts), and the Treasury
 * interest that line 2 column B starts from. Each stated answer is optional:
 * absent means no California difference, so none is a missing input
 * (tests/integration/optionalInputs/ca-schedule-ca.ts), but for line 2 column
 * C on a return with tax-exempt interest.
 */

import {
  BOND_PREMIUM_ELECTION_KEY,
  CA_MISC_DEDUCTION_KEYS,
  CA_SCHEDULE_CA_TEXT_KEYS,
  caScheduleCaAdditionKey,
  isInterestFactKey,
  readCaScheduleCaLine27,
  readCaScheduleCaStatedAmounts,
  type CaScheduleCaAdditionLine,
  type CaScheduleCaStatedAmounts,
  type CaScheduleCaSubtractionLine,
} from "../../../facts/index.js";
import { documentTaxExemptInterest } from "../../../federal/1040/taxExemptInterest.js";
import { boxNotKnown } from "../../../incomeInDollars.js";
import { roundDollars, sum } from "../../../money.js";
import {
  factsInCategory,
  missingInputs,
  num,
  text,
  type ResolverInputs,
} from "../../../resolverInputs.js";

export interface ScheduleCaStatedInfo {
  /** Columns B and C as stated, by line; absent lines have no California difference. */
  caStatedAmounts?: CaScheduleCaStatedAmounts;
  /** Line 2 column B: the Treasury interest in federal income; "waits" while an amount or the premium's answer is not known. */
  caTreasuryInterest?: number | "waits";
  /** Line 2 column C waits: no answer says how much of the tax-exempt interest California taxes. */
  caExemptInterestWaits?: boolean;
  /** Line 19b: the last name of the person paid alimony. */
  caAlimonyRecipientLastName?: string;
  /** Lines 1h and 24z: the type of a stated item. */
  caLine1hDescription?: string;
  caLine24zDescription?: string;
  /** Part II line 27: the signed amount and its type. */
  caLine27Amount?: number;
  caLine27Description?: string;
  /** Part II lines 19 and 20. */
  caUnreimbursedEmployeeExpenses?: number;
  caTaxPreparationFees?: number;
  /** Part II line 21: the other expenses besides the investment fees (misc_deductions.other_expenses). */
  caOtherExpenses?: number;
}

const interestForms = (inputs: ResolverInputs) =>
  factsInCategory(inputs, "investment_income").filter((row) => isInterestFactKey(row.key));

const boxTotal = (rows: ReadonlyArray<{ value: unknown }>, box: "box3" | "box12") =>
  sum(...rows.map((row) => (row.value as Record<string, unknown>)[box]));

/*
 * The Treasury interest "included in federal income"
 * (ftb-pub-1001-2025::sec::nontaxable-combat-pay-election::b02), in dollars:
 * box 3 of every 1099-INT, less the premium of box 12 when Schedule B takes it
 * off (the section 171 election, federal/schedule-b/bondPremium.ts).
 */
function treasuryInterest(inputs: ResolverInputs): number | "waits" {
  const rows = interestForms(inputs);
  if (rows.some((row) => boxNotKnown(row.value, "box3"))) return "waits";
  const premium = boxTotal(rows, "box12");
  if (premium === 0) return boxTotal(rows, "box3");
  const election = inputs.factByKey.get(BOND_PREMIUM_ELECTION_KEY);
  if (typeof election !== "boolean") return "waits";
  return sum(boxTotal(rows, "box3"), election ? -premium : 0);
}

/* The section 171 answer line 2 column B reads, on a return with Treasury bond premium. */
export const treasuryPremiumAnswer = (inputs: ResolverInputs): Record<string, unknown> =>
  boxTotal(interestForms(inputs), "box12") > 0
    ? { [BOND_PREMIUM_ELECTION_KEY]: inputs.factByKey.get(BOND_PREMIUM_ELECTION_KEY) }
    : {};

/*
 * The line 2 column C answer, asked of a return with "tax-exempt interest on
 * your federal Form 1040 or 1040-SR, line 2a": California taxes the part from
 * other states' bonds, and from a mutual fund with less than half its assets in
 * U.S. and California obligations
 * (ca-540-sched-ca-inst-2025::sec::line-2-taxable-interest::b02, ::b03; R&TC
 * sections 17143 and 17145(a), ca-rtc-2025::sec::s17143::text, ::s17145::a). No
 * box of a Form 1099 says which part that is. 0 is an answer. A K-1's interest
 * is not in it: that is an answer of its holding (k1Differences.ts).
 */
export function exemptInterestAnswer(inputs: ResolverInputs): Record<string, unknown> {
  const hasExemptInterest = sum(documentTaxExemptInterest(inputs)) > 0;
  const { additions } = readCaScheduleCaStatedAmounts(inputs.facts);
  return hasExemptInterest ? { [caScheduleCaAdditionKey("2b")]: additions["2b"] } : {};
}

export function resolveStatedAdjustments(inputs: ResolverInputs): ScheduleCaStatedInfo {
  return {
    caStatedAmounts: readCaScheduleCaStatedAmounts(inputs.facts),
    caTreasuryInterest: treasuryInterest(inputs),
    caExemptInterestWaits: missingInputs(exemptInterestAnswer(inputs)).length > 0,
    caAlimonyRecipientLastName: text(inputs, CA_SCHEDULE_CA_TEXT_KEYS.alimonyRecipientLastName),
    caLine1hDescription: text(inputs, CA_SCHEDULE_CA_TEXT_KEYS.line1hDescription),
    caLine24zDescription: text(inputs, CA_SCHEDULE_CA_TEXT_KEYS.line24zDescription),
    caLine27Amount: readCaScheduleCaLine27(inputs.facts),
    caLine27Description: text(inputs, CA_SCHEDULE_CA_TEXT_KEYS.line27Description),
    caUnreimbursedEmployeeExpenses: num(
      inputs,
      CA_MISC_DEDUCTION_KEYS.unreimbursedEmployeeExpenses,
    ),
    caTaxPreparationFees: num(inputs, CA_MISC_DEDUCTION_KEYS.taxPreparationFees),
    caOtherExpenses: num(inputs, CA_MISC_DEDUCTION_KEYS.otherExpenses),
  };
}

/* A stated column B amount, rounded; blank when not stated or 0. */
export function statedSubtraction(
  info: ScheduleCaStatedInfo,
  line: CaScheduleCaSubtractionLine,
): number | undefined {
  const amount = info.caStatedAmounts?.subtractions[line];
  return amount === undefined || amount === 0 ? undefined : roundDollars(amount);
}

/* A stated column C amount, rounded; blank when not stated or 0. */
export function statedAddition(
  info: ScheduleCaStatedInfo,
  line: CaScheduleCaAdditionLine,
): number | undefined {
  const amount = info.caStatedAmounts?.additions[line];
  return amount === undefined || amount === 0 ? undefined : roundDollars(amount);
}
