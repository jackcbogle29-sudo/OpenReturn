/*
 * The Form 8960 answers the resolver reads from facts for lines 3, 5c, 7, 9c,
 * 13 and the election boxes, and the ones Form 8960 asks for while it files.
 */

import {
  NET_INVESTMENT_INCOME_KEYS as KEYS,
  hasDistributionCode,
  isNonresidentSpouseElection,
  isRetirementDistributionFactKey,
  type RetirementDistributionFactValue,
} from "../../facts/index.js";
import {
  factsInCategory,
  filingStatusOf,
  missingInputs,
  num,
  type ResolverInputs,
} from "../../resolverInputs.js";
import { rowTaxable } from "../1040/rowTaxable.js";
import { form8621Totals } from "../8621/totals.js";
import { isSaleOfUnknownActivity } from "../passThrough/passiveActivity.js";
import { entitiesOnReturn, k1EntitiesWithRoute } from "../passThrough/receipts.js";
import type { Form8960FilingInfo } from "./filingInfo.js";
import { NIIT_THRESHOLDS } from "./lines.js";
import { qefDistributesEarlierEarnings } from "./pficMagi.js";

type StatedAnswers = Pick<
  Form8960FilingInfo,
  | "nonqualifiedAnnuities"
  | "partnershipDispositionAdjustment"
  | "nuaGain"
  | "excludedLossCarriedIn"
  | "otherModifications"
  | "trustMagiAdjustment"
  | "qefEarlierInclusionDistributions"
  | "allowedMiscInvestmentExpenses"
  | "cfcSection1411gElection"
  | "nonresidentSpouseElection"
  | "jointElectionAppliedForNiit"
>;

const yesNo = (inputs: ResolverInputs, key: string): boolean | undefined => {
  const value = inputs.factByKey.get(key);
  return typeof value === "boolean" ? value : undefined;
};

/* The Forms 1099-R on the return. */
const distributions = (inputs: ResolverInputs): RetirementDistributionFactValue[] =>
  factsInCategory(inputs, "retirement")
    .filter((row) => isRetirementDistributionFactKey(row.key))
    .map((row) => row.value as RetirementDistributionFactValue);

/* Line 5b: a Form 1099-R with NUA in box 6 (employer securities distributed this year). */
const hasNetUnrealizedAppreciation = (inputs: ResolverInputs): boolean =>
  distributions(inputs).some((distribution) => (distribution.box6 ?? 0) > 0);

/* Line 3: each code D 1099-R's taxable amount (rowTaxable: box 2a, else box 1), or "undetermined" (box 2b). */
function nonqualifiedAnnuities(inputs: ResolverInputs): number[] | "undetermined" | undefined {
  const codeD = distributions(inputs).filter((distribution) =>
    hasDistributionCode(distribution, ["D"]),
  );
  if (codeD.length === 0) return undefined;
  const amounts = codeD.map(rowTaxable);
  return amounts.every((amount) => amount !== undefined) ? amounts : "undetermined";
}

export function form8960StatedAnswers(inputs: ResolverInputs): StatedAnswers {
  const election = inputs.factByKey.get(KEYS.nonresidentSpouseElection);
  const joint = filingStatusOf(inputs) === "married_filing_jointly";
  return {
    nonqualifiedAnnuities: nonqualifiedAnnuities(inputs),
    partnershipDispositionAdjustment: num(inputs, KEYS.partnershipDispositionAdjustment),
    nuaGain: num(inputs, KEYS.nuaGain),
    excludedLossCarriedIn: num(inputs, KEYS.excludedLossCarriedIn),
    otherModifications: num(inputs, KEYS.otherModifications),
    trustMagiAdjustment: num(inputs, KEYS.trustMagiAdjustment),
    qefEarlierInclusionDistributions: num(inputs, KEYS.qefEarlierInclusionDistributions),
    allowedMiscInvestmentExpenses: num(inputs, KEYS.allowedMiscInvestmentExpenses),
    cfcSection1411gElection: yesNo(inputs, KEYS.cfcSection1411gElection),
    nonresidentSpouseElection:
      joint && isNonresidentSpouseElection(election) ? election : undefined,
    jointElectionAppliedForNiit: yesNo(inputs, KEYS.jointElectionAppliedForNiit),
  };
}

/*
 * Line 5c: "If you materially participated ... in a trade or business activity
 * of the partnership or S corporation ... and that trade or business activity
 * isn’t the trade or business of trading in financial instruments or
 * commodities, then you must calculate the adjustment to report on line 5c"
 * (irs-8960-inst-2025::sec::disposition-of-partnership-interest-or::b01). A
 * holding shows such a sale: all of the interest with a gain or a loss, or part
 * of an S corporation's stock. The adjustment needs what the entity's own
 * property would sell for (usc-26-2025::sec::s1411::c-4), which no K-1 prints.
 */
export const soldBusinessWorkedIn = (inputs: ResolverInputs): boolean =>
  entitiesOnReturn(inputs).some(({ holding }) => {
    if (holding?.materiallyParticipated !== true) return false;
    if (holding.tradesFinancialInstruments === true) return false;
    const soldAll = holding.disposedOfEntirely === true && (holding.gainOnDisposition ?? 0) !== 0;
    return soldAll || holding.partialDisposal !== undefined;
  });

/*
 * The holdings of the interests sold that may be such a business: nobody has said if the
 * owner worked in it, and the K-1 has nothing in boxes 1 to 3 that would make another
 * form ask. Line 5a has the whole gain or loss until then. An owner of investments or of
 * a rental has no adjustment.
 */
const mayHaveWorkedInSold = (inputs: ResolverInputs): string[] =>
  entitiesOnReturn(inputs)
    .filter((entity) => {
      const { materiallyParticipated, soldActivity, tradesFinancialInstruments } =
        entity.holding ?? {};
      return (
        isSaleOfUnknownActivity(entity, entity.items) &&
        materiallyParticipated === undefined &&
        tradesFinancialInstruments !== true &&
        (soldActivity ?? "business") === "business"
      );
    })
    .map(({ holdingKey }) => holdingKey);

/* What line 5c waits on. */
function dispositionAnswersMissing(inputs: ResolverInputs, stated: StatedAnswers): string[] {
  const unstated = stated.partnershipDispositionAdjustment === undefined;
  return [
    ...(unstated && soldBusinessWorkedIn(inputs) ? [KEYS.partnershipDispositionAdjustment] : []),
    ...mayHaveWorkedInSold(inputs),
  ];
}

export const dispositionAdjustmentWaits = (
  inputs: ResolverInputs,
  stated: StatedAnswers,
): boolean => dispositionAnswersMissing(inputs, stated).length > 0;

/*
 * The answers Form 8960 asks for while it files: whether a couple's section
 * 6013(g) or (h) election applies for the NIIT, the MAGI change a trust
 * indicated for a negative box 14 code H amount, and the part of a QEF's
 * distributions out of earlier inclusions when they are larger than the
 * year's inclusions (pficMagi.ts), the gain attributable to NUA while a
 * Form 1099-R shows NUA (line5b.ts), and the adjustment for the sale of a
 * partnership or an S corporation the owner worked in (line 5c).
 */
export function statedAnswersMissing(inputs: ResolverInputs, stated: StatedAnswers): string[] {
  const negativeCodeH = k1EntitiesWithRoute(inputs, "form_8960_line_7").some(
    ({ entity, item }) => entity.form === "1041" && (item.amount ?? 0) < 0,
  );
  return [
    ...(stated.nonresidentSpouseElection !== undefined
      ? missingInputs({ [KEYS.jointElectionAppliedForNiit]: stated.jointElectionAppliedForNiit })
      : []),
    ...(negativeCodeH
      ? missingInputs({ [KEYS.trustMagiAdjustment]: stated.trustMagiAdjustment })
      : []),
    ...(hasNetUnrealizedAppreciation(inputs)
      ? missingInputs({ [KEYS.nuaGain]: stated.nuaGain })
      : []),
    ...(qefDistributesEarlierEarnings(form8621Totals(inputs)?.funds ?? [])
      ? missingInputs({
          [KEYS.qefEarlierInclusionDistributions]: stated.qefEarlierInclusionDistributions,
        })
      : []),
    ...dispositionAnswersMissing(inputs, stated),
  ];
}

/*
 * The threshold Who Must File tests the MAGI upper bound against: $125,000 for
 * a couple whose election is not applied for the NIIT, or while that answer is
 * missing (the lower threshold, so a Form 8960 is not missed); else the filing
 * status threshold.
 */
export function mustFileThreshold(
  status: string | undefined,
  stated: StatedAnswers,
): number | undefined {
  if (
    stated.nonresidentSpouseElection !== undefined &&
    stated.jointElectionAppliedForNiit !== true
  ) {
    return NIIT_THRESHOLDS.married_filing_separately;
  }
  return status ? NIIT_THRESHOLDS[status] : undefined;
}

/* Who Must File's investment income signal for line 3: a 1099-R with code D. */
export const hasNonqualifiedAnnuity = (stated: StatedAnswers): boolean =>
  stated.nonqualifiedAnnuities !== undefined;
