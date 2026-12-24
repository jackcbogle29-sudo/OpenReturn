import {
  BUSINESS_LOSS_LIMIT_KEYS,
  CA_BUSINESS_LOSS_LIMIT_KEYS,
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  CA_NOL_KEYS,
  CA_RESIDENCY,
  CA_RESIDENCY_DECISION_KEY,
  NOL_KEYS,
  getBusinessCasualtyEventFacts,
  getCaNolCarryoverRows,
  getCasualtyEventFacts,
  getPonziTheftFacts,
  readCaScheduleCaStatedAmounts,
} from "../../../facts/index.js";
import { rentalAnswerKey } from "../../../federal/461/classify.js";
import { businessLossesWithoutIncome } from "../../../federal/461/resolveInfo.js";
import { RENTAL_TYPES } from "../../../federal/passThrough/itemTypes.js";
import { receivedOnReturn } from "../../../federal/passThrough/receipts.js";
import { roundDollars } from "../../../money.js";
import { num, resolveMustFile, type ResolverInputs } from "../../../resolverInputs.js";
import { californiaBusinessLosses } from "../3461/mustFile.js";
import { californiaK1LossAboveFederal } from "../k1California.js";
import { scheduleDCaMustFile } from "../schedule-d-ca/mustFile.js";
import {
  californiaCapitalFigures,
  federalCapitalLossCarryover,
} from "../schedule-d-ca/resolveInfo.js";
import type { Form3805VFilingInfo } from "./filingInfo.js";

const FILES_540_KEY = "decisions.scope.must_file_ca_540";
const FILES_540NR_KEY = "decisions.scope.must_file_540nr";

export const FORM_540NR_GAP =
  "Form 540NR files: FTB 3805V then takes Part I Section B, whose columns split each business and nonbusiness amount by California source and by the part of the year as a resident (ca-3805v-inst-2025::sec::section-b-nonresidents-and-part-year-residents::b01, ::b02), and Part II reads Schedule CA (540NR) Part IV; the engine figures neither, so a loss that California lets you carry to 2026, a K-1's for example, is not on this return.";
export const BUSINESS_CAPITAL_CA_GAP =
  "The return states a federal business capital gain or loss while Schedule D (540) differs from federal Schedule D, and no California business capital amount is stated (ca_business_loss_limit.business_capital_gain), so lines 4, 5, 13 and 14 cannot be sorted.";

/* The California carryovers that 2025 can deduct. */
const priorRowsOf = (inputs: ResolverInputs) =>
  (getCaNolCarryoverRows(inputs.facts) ?? []).filter((row) => row.carryoverFrom2024 > 0);

/* Form 540NR and Schedule CA (540NR) take the deduction of a carryover, and nothing of a loss of 2025. */
export const deductsCaNolCarryover = (inputs: ResolverInputs): boolean =>
  priorRowsOf(inputs).length > 0;

const casualtyFactKeys = ({ facts }: ResolverInputs) =>
  [
    ...getCasualtyEventFacts(facts),
    ...getBusinessCasualtyEventFacts(facts),
    ...getPonziTheftFacts(facts),
  ].map(({ factKey }) => factKey);

const hasCasualty = (inputs: ResolverInputs) =>
  casualtyFactKeys(inputs).length > 0 ||
  (readCaScheduleCaStatedAmounts(inputs.facts).additions.p2_15 ?? 0) > 0;

/*
 * Who files (ca-3805v-inst-2025::sec::a-purpose::b01): the form figures "the
 * current year NOL and ... limit[s] the NOL carryover and disaster loss
 * deductions". A carryover from 2024 files it. A current year NOL needs a
 * business or casualty loss (deductions more than income); the resolver cannot
 * see the lines, so a California business loss (including Form 4797/4684/4835,
 * prior-year rental losses, and Schedule CA column B business subtractions) or
 * a personal/income-producing casualty loss on Form 540 or 540NR files the
 * form, and it comes off the return when it shows no NOL, carryover or
 * deduction (filesOnlyWithAmountOn in bindings.ts). The explicit decision wins.
 */
function mustFileOf(inputs: ResolverInputs, hasCarryover: boolean) {
  const files540 = inputs.decisionByKey.get(FILES_540_KEY) === true;
  const files540NR = inputs.decisionByKey.get(FILES_540NR_KEY) === true;
  const business = californiaBusinessLosses(inputs);
  const hasCurrentYearLoss = (business?.losses ?? 0) > 0 || hasCasualty(inputs);
  const lossFactKeys = [...(business?.entityKeys ?? []), ...casualtyFactKeys(inputs)];
  return resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_3805v",
    fallbacks: [
      {
        rule: "fallback: Form 540 or 540NR files with a California NOL or disaster loss carryover from 2024",
        value: (files540 || files540NR) && hasCarryover,
        triggeredByFactKeys: [CA_NOL_KEYS.priorYearCarryovers],
        triggeredByDecisionKeys: [files540 ? FILES_540_KEY : FILES_540NR_KEY],
      },
      {
        rule: "fallback: Form 540 or 540NR files and the return has a business or casualty loss, which can make a current year NOL",
        value: (files540 || files540NR) && hasCurrentYearLoss,
        triggeredByFactKeys: lossFactKeys,
        triggeredByDecisionKeys: [files540 ? FILES_540_KEY : FILES_540NR_KEY],
      },
    ],
  });
}

/*
 * Business capital net and business capital loss carryover split (26 CFR
 * § 1.172-3(b)) for Part I Section A lines 4, 5, 13 and 14.
 */
function californiaBusinessCapital(inputs: ResolverInputs): {
  businessCapitalNet: number;
  businessCapitalGap?: string;
  businessCapitalLossCarryover?: number;
} {
  const federalCapital = num(inputs, BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain);
  const californiaCapital = num(inputs, CA_BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain);
  const scheduleDCaFiles = scheduleDCaMustFile(inputs).value === true;
  const businessCapitalGap =
    scheduleDCaFiles &&
    federalCapital !== undefined &&
    federalCapital !== 0 &&
    californiaCapital === undefined
      ? BUSINESS_CAPITAL_CA_GAP
      : undefined;
  const businessCapitalNet = roundDollars(californiaCapital ?? federalCapital ?? 0);

  const caCarryoverStated = num(inputs, CA_CAPITAL_LOSS_CARRYOVER_KEY);
  const federalCarryover = federalCapitalLossCarryover(inputs);
  const carryover = caCarryoverStated ?? federalCarryover;
  const statedBusinessCarryover = num(inputs, NOL_KEYS.businessCapitalLossCarryover);
  const carryoverDiffers =
    caCarryoverStated !== undefined && caCarryoverStated !== federalCarryover;
  const businessCapitalLossCarryover =
    carryover <= 0 ? 0 : carryoverDiffers ? undefined : statedBusinessCarryover;
  return { businessCapitalNet, businessCapitalGap, businessCapitalLossCarryover };
}

/* Whether any Schedule E Part II K-1 rental is explicitly classified as non-trade-or-business. */
function hasNonbusinessK1Rental(inputs: ResolverInputs): boolean {
  const receipt = receivedOnReturn(inputs, "schedule_e_part_ii");
  if (receipt.kind !== "received") return false;
  return receipt.items.some(
    ({ entity, item }) =>
      (item.amount ?? 0) !== 0 &&
      RENTAL_TYPES.includes(item.type) &&
      inputs.factByKey.get(rentalAnswerKey(entity.key)) === false,
  );
}

/*
 * The carryover rows are optional by design: a taxpayer with no carryover says
 * nothing, and the form files with them. Schedule D (540)'s line 6 is the
 * California carryover, or the federal one when no California amount differs.
 */
export function resolve3805VInfo(inputs: ResolverInputs): Form3805VFilingInfo {
  const priorRows = priorRowsOf(inputs);
  const mustFile = mustFileOf(inputs, priorRows.length > 0);
  if (mustFile.value !== true) return { mustFile: { "form-3805v": mustFile } };
  const carryover =
    num(inputs, CA_CAPITAL_LOSS_CARRYOVER_KEY) ?? federalCapitalLossCarryover(inputs);
  const { k1Losses } = businessLossesWithoutIncome(inputs);
  const businessCapital = californiaBusinessCapital(inputs);
  return {
    mustFile: { "form-3805v": mustFile },
    missingInputs: { "form-3805v": [] },
    form3805v: {
      priorRows,
      capital: californiaCapitalFigures(inputs, carryover, false),
      ...businessCapital,
      hasNonbusinessK1Rental: hasNonbusinessK1Rental(inputs),
      lossFromPassThrough: k1Losses > 0 || californiaK1LossAboveFederal(inputs) > 0,
      nonresidentLossAlone:
        inputs.decisionByKey.get(CA_RESIDENCY_DECISION_KEY) === CA_RESIDENCY.nonresident &&
        priorRows.length === 0 &&
        !hasCasualty(inputs),
      gap: inputs.decisionByKey.get(FILES_540NR_KEY) === true ? FORM_540NR_GAP : undefined,
    },
  };
}
