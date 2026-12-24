import {
  AMT_KEYS,
  INVESTMENT_INTEREST_KEYS,
  isDividendFactKey,
  isInterestFactKey,
  isOidFactKey,
} from "../../facts/index.js";
import type { OidAsInterest } from "../../incomeForForms.js";
import { resolveIsoSpread } from "../../isoSpread.js";
import { roundDollars, sum } from "../../money.js";
import {
  filesByItsLinesFallback,
  missingInputs,
  num,
  resolveMustFile,
  sumInvestmentBox,
  type ResolverInputs,
} from "../../resolverInputs.js";
import { generalBusinessCreditNeedsTmt } from "../3800/resolveInfo.js";
import { k1InvestmentInterest } from "../4952/k1Items.js";
import { resolve8801Info } from "../8801/resolveInfo.js";
import { resolve8834Info } from "../8834/resolveInfo.js";
import { refuelingPersonalPart } from "../8911/resolveInfo.js";
import { resolveScheduleAInfo } from "../schedule-a/resolveInfo.js";
import type { Form6251FilingInfo } from "./filingInfo.js";
import { k1AmtItems, withK1Amounts } from "./k1AmtItems.js";
import {
  amtForeignTaxCarryovers,
  missingAdjustmentAnswers,
  statedAdjustments,
  trustAmtItems,
} from "./statedInputs.js";

/*
 * irs-6251-inst-2025::sec::who-must-file::b01: attach Form 6251 when line 7 is more
 * than line 10 (statement 1), when a general business credit or the credits for
 * prior year minimum tax (8801), qualified electric vehicles (8834) or refueling
 * property (8911) are claimed (statements 2 and 3), or when lines 2c through 3 are
 * negative and line 7 would be more than line 10 without them (statement 4).
 * Statements 1 and 4 need the form's own lines, which the resolver cannot see:
 * the spec's filesWhenItsLines tests them on the settled return
 * (whoFilesByLines.ts), and filesByItsLinesFallback files the form on the pass
 * that adds it. The resolver itself files the form for an incentive stock
 * option exercise (a spread above 0, or a Form 3921 on file) before any line is
 * known. A filed Form 8801 files the form too (statement 3), and its line 23 reads
 * line 9. So does a Form 8911 with a personal use part (statement 3): its line 8
 * reads line 9. So does a Form 8834 (statement 3): its line 5 reads line 9; the
 * form may file although Form 8582-CR allows no credit and Form 8834 leaves the
 * return. The resolver cannot see whether line 10 of Form 8911 ends above 0, so
 * the form may file for a personal part that the tax limit leaves at 0 (KNOWN
 * GAP). Form 3800 files it for a general business credit outside the specified
 * credits (statement 2: "either line 6 ... or line 25 of Form 3800 is more than
 * zero"); the resolver sees the credit's line, not the line's amount (KNOWN GAP,
 * as for Form 8911).
 */
export function resolve6251Info(inputs: ResolverInputs): Form6251FilingInfo {
  const iso = resolveIsoSpread(inputs);
  const form8801 = resolve8801Info(inputs).mustFile?.["form-8801"];
  const resolution = resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_6251",
    fallbacks: [
      {
        rule: `fallback: an ISO spread of $${iso.spread ?? 0} (files when above $0, or with a Form 3921 on file)`,
        value: iso.hasExercise,
        triggeredByFactKeys: [AMT_KEYS.isoExerciseSpread],
      },
      {
        rule: "fallback: Form 8801 files (the credit for prior year minimum tax)",
        value: form8801?.value === true,
        triggeredByFactKeys: form8801?.derivation?.triggeredByFactKeys ?? [],
      },
      {
        rule: "fallback: Form 8911 has a personal use part (the refueling property credit)",
        value: refuelingPersonalPart(inputs),
      },
      {
        rule: "fallback: Form 8834 files (the qualified electric vehicle credit; its line 5 reads line 9)",
        value: resolve8834Info(inputs).mustFile?.["form-8834"]?.value === true,
      },
      {
        rule: "fallback: Form 3800 has a credit outside the specified credits (its line 6 or 25, and line 14 reads line 9)",
        value: generalBusinessCreditNeedsTmt(inputs),
      },
      filesByItsLinesFallback(inputs, "form-6251"),
    ],
  });
  const itemizeDecision = inputs.decisionByKey.get("decisions.itemize_vs_standard");
  const itemizesDeductions =
    itemizeDecision === "itemized" ? true : itemizeDecision === "standard" ? false : undefined;
  const filesScheduleA = resolveScheduleAInfo(inputs).mustFile?.["schedule-a"]?.value === true;
  const amtDisallowedInterestCarryover = num(
    inputs,
    INVESTMENT_INTEREST_KEYS.amtDisallowedCarryover,
  );
  // Without Schedule A, a trading fund's interest on Schedule E still has a line 2c (bindings.ts).
  const onScheduleE = k1InvestmentInterest(inputs).tradingFunds.length > 0;
  const needsAmtCarryover =
    (itemizesDeductions === true || onScheduleE) &&
    (num(inputs, INVESTMENT_INTEREST_KEYS.disallowedCarryover) ?? 0) > 0;
  const stated = statedAdjustments(inputs);
  const k1Items = k1AmtItems(inputs, stated);
  const amtAdjustments = withK1Amounts(stated, k1Items);
  const trust = trustAmtItems(inputs);
  const amtCarryovers = amtForeignTaxCarryovers(inputs);
  const privateActivityInterest = privateActivityBondInterest(inputs);
  return {
    mustFile: { "form-6251": resolution },
    /*
     * Line 2a needs the choice only when Schedule A files, as 1040 line 12e does.
     * Line 2c needs last year's AMT carryover only when there was a regular one.
     * Line 2i needs what a recorded exercise waits for (its Form 3921, or whether
     * the shares were held). An unstated spread is not asked: Cade records it only
     * for an exercise, so a return that files for another reason (Form 8801, the
     * decision) does not wait on it, and line 2i is blank.
     * Line 2t needs the independent producer answer for stated oil and gas
     * wells. Line 2g needs the private activity bond part of the tax-exempt
     * OID. Line 2j waits with a trust K-1 that waits, and line 4 with any K-1
     * that has an AMT item. Line 8 needs the AMT
     * foreign tax credit carryover of a category whose regular one is above 0. The other stated
     * adjustments are not asked: absent means none (QUESTIONS.md).
     */
    missingInputs: {
      "form-6251": [
        ...missingInputs({
          ...(filesScheduleA ? { "decisions.itemize_vs_standard": itemizesDeductions } : {}),
          ...(needsAmtCarryover
            ? { [INVESTMENT_INTEREST_KEYS.amtDisallowedCarryover]: amtDisallowedInterestCarryover }
            : {}),
        }),
        ...(iso.hasExercise ? iso.missing : []),
        ...missingAdjustmentAnswers(amtAdjustments),
        ...(privateActivityInterest === "waits" ? [AMT_KEYS.privateActivityBondOid] : []),
        ...(trust?.kind === "waiting" ? trust.factKeys : []),
        ...(k1Items?.waitsOn ?? []),
        ...amtCarryovers.missing,
      ],
    },
    itemizesDeductions,
    amtDisallowedInterestCarryover,
    privateActivityBondInterest: privateActivityInterest,
    isoExerciseSpread: iso.spread,
    isoSharesSoldInYear: iso.soldInYear,
    amtAdjustments,
    ...(k1Items ? { k1AmtItems: k1Items } : {}),
    ...(trust ? { trustAmtItems: trust } : {}),
    amtForeignTaxCarryover: amtCarryovers.carryovers,
  };
}

/*
 * The part of the tax-exempt OID that is from private activity bonds, as
 * stated. It is asked for when a tax-exempt Form 1099-OID has no box 2
 * (AMT_KEYS.privateActivityBondOid). The answer can count a bond with a box 2
 * too, if its payer put the interest there. An answer that ingest-1099-oid took
 * back (null), or that is more than all the interest on those forms, is asked
 * for again.
 */
function statedPrivateActivityOid(inputs: ResolverInputs): number | undefined {
  const forms = inputs.facts
    .filter((fact) => isOidFactKey(fact.key))
    .map((fact) => fact.value as OidAsInterest)
    .filter(({ box8 }) => sum(box8) > 0);
  const stated = num(inputs, AMT_KEYS.privateActivityBondOid);
  const all = roundDollars(sum(...forms.map(({ box8 }) => box8)));
  if (stated !== undefined && roundDollars(stated) <= all) return stated;
  const askedBefore = inputs.factByKey.has(AMT_KEYS.privateActivityBondOid);
  return forms.some(({ oid }) => askedBefore || oid.statedInterest === 0) ? undefined : 0;
}

/*
 * Line 2g: 1099-INT box 9, 1099-DIV box 13, and the stated part of the
 * tax-exempt OID; undefined when no such form is on file.
 */
function privateActivityBondInterest(inputs: ResolverInputs): number | "waits" | undefined {
  const has1099 = inputs.facts.some(
    (fact) =>
      fact.category === "investment_income" &&
      (isInterestFactKey(fact.key) || isDividendFactKey(fact.key)),
  );
  if (!has1099) return undefined;
  const oid = statedPrivateActivityOid(inputs);
  if (oid === undefined) return "waits";
  return sum(
    sumInvestmentBox(inputs, "box9", isInterestFactKey),
    sumInvestmentBox(inputs, "box13", isDividendFactKey),
    oid,
  );
}
