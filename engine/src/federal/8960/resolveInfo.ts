/*
 * Form 8960's resolver: who files, the answers it asks for, and what its
 * lines read. Schedule 2's resolver reads it too.
 */

import { NET_INVESTMENT_INCOME_KEYS } from "../../facts/index.js";
import {
  filingStatusOf,
  missingInputs,
  num,
  resolveMustFile,
  type ResolverInputs,
} from "../../resolverInputs.js";
import { k1KeysWithRoute, receivedOnReturn } from "../passThrough/receipts.js";
import type { Route } from "../passThrough/routes.js";
import { resolveScheduleAInfo } from "../schedule-a/resolveInfo.js";
import { resolveScheduleEInfo } from "../schedule-e/resolveInfo.js";
import type { Form8960FilingInfo } from "./filingInfo.js";
import { k1OtherFormIncome } from "./k1OtherFormIncome.js";
import { NIIT_THRESHOLDS, nonpassiveK1Sales } from "./lines.js";
import {
  investmentSignals,
  missingBasisGain,
  niitMagiUpperBound,
  tradeOrBusinessAnswersMissing,
} from "./mustFile.js";
import {
  dispositionAdjustmentWaits,
  form8960StatedAnswers,
  hasNonqualifiedAnnuity,
  mustFileThreshold,
  soldBusinessWorkedIn,
  statedAnswersMissing,
} from "./statedAnswers.js";

const ALLOCABLE_TAX_KEY = "state_local_tax.allocable_to_investment_income";

/*
 * irs-8960-inst-2025::sec::who-must-file::b01 and application-to-individuals::b01:
 * MAGI over the filing-status threshold, with investment income (investmentSignals).
 * MAGI is an upper bound from facts (niitMagiUpperBound), so a missed 8960 needs income
 * with no facts; set decisions.scope.must_file_8960 for that case. While a
 * sale's missing basis decides the test (the bound is over the threshold only
 * with that sale's gain), the answer waits, as the sale on Form 8949 does.
 */
function form8960Resolution(inputs: ResolverInputs) {
  const status = filingStatusOf(inputs);
  // Lines 3, 5c, 7, 9c, 13 and the election boxes (statedAnswers.ts).
  const stated = form8960StatedAnswers(inputs);
  const threshold = mustFileThreshold(status, stated);
  // With no filing status yet, count a spouse's income too, and test the lowest threshold.
  const joint = status === undefined || status === "married_filing_jointly";
  const { hasInvestment: hasSignal, ...signals } = investmentSignals(inputs, joint);
  const hasInvestment = hasSignal || hasNonqualifiedAnnuity(stated);
  const magi = niitMagiUpperBound(inputs, joint);
  const underEvery = magi <= Math.min(...Object.values(NIIT_THRESHOLDS));
  const basisDecides =
    threshold !== undefined && magi > threshold && magi - missingBasisGain(inputs) <= threshold;
  const resolution = resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_8960",
    fallbacks:
      (threshold === undefined || basisDecides) && hasInvestment && !underEvery
        ? []
        : [
            {
              rule: `fallback: investment income present (${hasInvestment}) and MAGI (upper bound) $${magi} > $${threshold ?? "?"}`,
              value: hasInvestment && threshold !== undefined && magi > threshold,
            },
          ],
  });
  return { resolution, stated, signals, k1MayOweNiit: threshold !== undefined && magi > threshold };
}

/*
 * The part of a K-1's deductions that belongs to net investment income, which the
 * owner states for line 10:
 * - on Schedule A line 16, for an itemizer: an expense of a partnership or an S
 *   corporation that the line lists, and a trust's estate tax deduction (box 10),
 *   "Deductions for estate and generation-skipping taxes allowed by section
 *   691(c) that are allocable to net investment income"
 *   (cfr-26-2025::sec::s1.1411-4::f-3-v);
 * - on Schedule 1 line 24k, an ended trust's excess deductions (box 11 code A):
 *   those over its investment income are the beneficiary's (::g-4-iii). Code B needs no
 *   answer here: its taxes are line 9b's, and home mortgage interest is no
 *   deduction of ::f-3.
 */
function line10Answer(inputs: ResolverInputs, itemizes: boolean): string[] {
  const key = NET_INVESTMENT_INCOME_KEYS.additionalModifications;
  const used = (route: Route) => k1KeysWithRoute(inputs, route).length > 0;
  const asked = (itemizes && used("schedule_a_line_16")) || used("schedule_1_line_24k");
  return asked ? missingInputs({ [key]: num(inputs, key) }) : [];
}

export function resolve8960Info(inputs: ResolverInputs): Form8960FilingInfo {
  const { resolution, stated, signals, k1MayOweNiit } = form8960Resolution(inputs);
  const files = resolution.value === true;
  // Line 9b (…::sec::line-9b-state-local-and-foreign-income-tax::b02): the taxpayer's allocation.
  const allocableTax = num(inputs, ALLOCABLE_TAX_KEY);
  const itemizes = resolveScheduleAInfo(inputs).mustFile?.["schedule-a"]?.value === true;
  // Line 4b reads Schedule E's lines, so only while Schedule E files.
  const scheduleE = resolveScheduleEInfo(inputs);
  const rentalProperties =
    scheduleE.mustFile?.["schedule-e"]?.value === true ? scheduleE.rentalProperties : undefined;
  const openAnswers = files ? tradeOrBusinessAnswersMissing(inputs, rentalProperties) : [];
  const onOtherForms = k1OtherFormIncome(inputs);
  const k1Sales = nonpassiveK1Sales(receivedOnReturn(inputs, "form_4797_line_2"));
  // Worksheet line 2(h): a K-1's gain or loss comes out on line 5b or 5c.
  const takesK1Out =
    k1Sales.length > 0 ||
    [onOtherForms.ordinaryGains, onOtherForms.conversionGains, onOtherForms.capitalGains].some(
      (gain) => gain !== 0,
    ) ||
    (soldBusinessWorkedIn(inputs) && (stated.partnershipDispositionAdjustment ?? 0) !== 0);
  const excludedLossCarriedInWaits =
    signals.capitalLossCarriedIn && takesK1Out && stated.excludedLossCarriedIn === undefined;
  return {
    mustFile: { "form-8960": resolution },
    missingInputs: {
      "form-8960": [
        // Line 9b: what an itemizer states of the taxes on Schedule A.
        ...(files && itemizes ? missingInputs({ [ALLOCABLE_TAX_KEY]: allocableTax }) : []),
        ...(files ? line10Answer(inputs, itemizes) : []),
        ...openAnswers,
        ...(files ? onOtherForms.waitsOn : []),
        ...(files ? statedAnswersMissing(inputs, stated) : []),
        ...(files && excludedLossCarriedInWaits
          ? [NET_INVESTMENT_INCOME_KEYS.excludedLossCarriedIn]
          : []),
      ],
    },
    ...stated,
    partnershipDispositionAdjustmentWaits: dispositionAdjustmentWaits(inputs, stated),
    // Line 4b's scheduleCNonpassive; line 5b's nonpassiveBusinessKeys and capitalLossCarriedIn.
    ...signals,
    excludedLossCarriedInWaits,
    nonpassiveBusinessKeys: [...signals.nonpassiveBusinessKeys, ...k1Sales],
    rentalProperties,
    stateLocalTaxAllocableToInvestmentIncome: allocableTax,
    // Line 10 (…::sec::line-10-additional-modifications::b01): recorded when stated; asked only by line10Answer.
    additionalModifications: num(inputs, NET_INVESTMENT_INCOME_KEYS.additionalModifications),
    k1MayOweNiit,
    passThroughBusiness: receivedOnReturn(inputs, "schedule_e_part_ii"),
    k1OtherFormIncome: onOtherForms,
    passThroughNetInvestmentAdjustment: receivedOnReturn(inputs, "form_8960_line_7"),
  };
}
