/*
 * Who files Schedule D (540). FTB 3805E reads it too: a capital asset
 * installment sale is a line 1 row whenever this schedule files.
 */

import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  californiaBasisKeyOf,
  getQofInvestmentFacts,
  printsShareCount,
  readInstallmentSaleFacts,
  type TradeFactValue,
} from "../../../facts/index.js";
import type { BoxedTrade } from "../../../federal/8949/copyPlan.js";
import { qofForm8949FactKeys } from "../../../federal/8997/lines.js";
import { isRealEstateSaleRow } from "../../../federal/schedule-d/realEstateSales.js";
import type { MustFileResolution } from "../../../filingInfo.js";
import { roundDollars, sum } from "../../../money.js";
import { num, resolveMustFile, type ResolverInputs } from "../../../resolverInputs.js";
import { differsThisYear } from "../3805e/sale.js";
import { k1GainsAgainstFederal } from "../k1CapitalGain.js";
import { californiaTrustCarryover } from "../k1LossCarryover.js";
import { k1SaleBasesAsked } from "../k1SaleBasis.js";
import type { ScheduleD1FilingInfo } from "../schedule-d-1/filingInfo.js";
import { resolveScheduleD1Info } from "../schedule-d-1/resolveInfo.js";
import type { CaliforniaSale } from "./lines.js";

const MUST_FILE_KEY = "decisions.scope.must_file_schedule_d_ca";
export const FILES_540_KEY = "decisions.scope.must_file_ca_540";

export interface SaleWithBases {
  californiaBasisKey: string;
  federalBasis: number | undefined;
  californiaBasis: number | undefined;
  sale: CaliforniaSale;
}

/*
 * Column (a), as Form 8949 prints it: "100 sh Z CO" (the form's example: "100
 * shares of “Z” Co."). Property that is not stock (real estate, a gift
 * annuity's property) prints its description alone (noShareCount).
 */
function describeSale(trade: TradeFactValue): string {
  if (
    trade.noShareCount === true ||
    printsShareCount(trade.description) ||
    trade.quantity === undefined
  ) {
    return trade.description;
  }
  return `${trade.quantity} sh ${trade.description}`;
}

/*
 * The column (f) codes whose amount California has too, so column (c) is the
 * federal basis less column (g). "Subchapter O ... relating to gain or loss on
 * disposition of property, shall apply" (ca-rtc-2025::sec::s18031::text): B
 * corrects the basis, and W is a wash sale loss (section 1091, in that
 * subchapter). C, M and T have no amount of their own
 * (irs-8949-inst-2025::sec::part-ii::b31, b35, b37), and "California taxes long
 * and short term capital gains as regular income"
 * (ca-540-sched-ca-inst-2025::sec::line-7a-capital-gain-or-loss::b01).
 */
const CALIFORNIA_CODES = /^[BCMTW]+$/;

/*
 * Another code's amount, and a column (g) that is a gap, stay an adjustment. So
 * does a wash sale with a stated California basis: its loss is not the federal one.
 */
function correctedBasis({ trade, basis, adjustment }: BoxedTrade, statesCaliforniaBasis: boolean) {
  const { code = "", amount = 0, amountGap } = adjustment ?? {};
  const adjusted = (trade.adjustmentAmount ?? 0) !== 0 || amountGap !== undefined;
  const follows =
    CALIFORNIA_CODES.test(code) &&
    amountGap === undefined &&
    !(statesCaliforniaBasis && code.includes("W"));
  return follows && basis !== undefined
    ? { basis: sum(basis, -amount), adjusted: false }
    : { basis, adjusted };
}

/*
 * DECISION (2026-12-23, by the author, schedule-d-ca-1): a real estate sale
 * with a federal column (g) amount (the home exclusion, selling expenses, a
 * loss that is not deductible) is a row with the federal column (h) as its gain
 * or loss, and columns (b) and (c) blank. Text A: column (b), "Enter in this
 * column either the gross sales price or the net sales price", and the basis in
 * column (c) (ca-540-sched-d-inst-2025::sec::line-1::b01, b02). Text B: on the
 * exclusion, "California law conforms to this provision"
 * (ftb-pub-1001-2025::sec::capital-gains-or-losses::b03). The schedule has no
 * column for the excluded gain, and (b) less (c) would tax it. A California
 * basis that is not the federal one stays the gap of any adjusted sale.
 */
function realEstateAmounts(
  { trade, basis }: BoxedTrade,
  californiaBasis: number | undefined,
): Partial<CaliforniaSale> {
  if (trade.adjustmentGap !== undefined) return { saleGap: trade.adjustmentGap };
  if ((trade.adjustmentAmount ?? 0) === 0 || californiaBasis !== undefined) return {};
  return {
    federalGainOrLoss: sum(
      roundDollars(trade.proceeds),
      -roundDollars(basis ?? 0),
      roundDollars(trade.adjustmentAmount),
    ),
  };
}

/*
 * ca-540-sched-d-inst-2025::sec::line-1::b01, "List each capital asset
 * transaction": every sale on the federal return, with its California basis
 * where a fact states one (::line-1::b02), else the federal basis; a K-1's
 * interest waits for the fact (k1SaleBasis.ts). A federal code B only corrects
 * the basis that the broker printed, so the corrected one is the federal basis and
 * the row has no adjustment left. The boxed trades and the fact keys are built in
 * one loop (partitionTrades), so index i of each is the same sale.
 */
export function salesWithBases(inputs: ResolverInputs): SaleWithBases[] {
  const asked = new Set(k1SaleBasesAsked(inputs));
  return inputs.trades.boxed.map((boxed, index) => {
    const factKey = inputs.trades.factKeys[index];
    const californiaBasisKey = californiaBasisKeyOf(factKey);
    const californiaBasis = num(inputs, californiaBasisKey);
    const federal = correctedBasis(boxed, californiaBasis !== undefined);
    return {
      californiaBasisKey,
      federalBasis: federal.basis,
      californiaBasis,
      sale: {
        description: describeSale(boxed.trade),
        salesPrice: boxed.trade.proceeds,
        basis: asked.has(californiaBasisKey) ? undefined : (californiaBasis ?? federal.basis),
        adjusted: federal.adjusted,
        ...(isRealEstateSaleRow(factKey) && realEstateAmounts(boxed, californiaBasis)),
        // A foreign-currency sale with no rate has no dollar amounts (partitionTrades.ts).
        rateGap: boxed.rateGap,
        waitsForRate: boxed.waitsForRate,
      },
    };
  });
}

/* A capital asset installment sale with a form this year whose California amounts differ (3805e/sale.ts). */
function installmentSalesThatDiffer(inputs: ResolverInputs): string[] {
  return readInstallmentSaleFacts(inputs.facts)
    .sales.filter(({ key, value }) => value.use === "capital_asset" && differsThisYear(key, value))
    .map(({ key }) => key);
}

type Section1231 = ScheduleD1FilingInfo["californiaSection1231Gain"];

/*
 * A section 1231 gain that goes to Schedule D is a capital gain on both returns:
 * when California's (Schedule D-1 line 7 or 9) is not the federal one (Form 4797
 * to federal Schedule D line 11), the capital gains differ (::purpose::b01).
 */
function section1231Fallback(section1231: Section1231, files540: boolean) {
  const differs = files540 && section1231?.differs === true;
  return {
    rule: `fallback: Form 540 files (${files540}) and the Schedule D-1 section 1231 gain differs from the federal Form 4797 gain (${differs})`,
    value: differs,
    triggeredByFactKeys: [],
    triggeredByDecisionKeys: [FILES_540_KEY],
  };
}

/*
 * A gain deferred into a qualified opportunity fund this year (Form 8949 code
 * Z), or a deferred gain included this year (code Y): "California does not
 * conform to the deferral and exclusion of capital gains reinvested or invested
 * in qualified opportunity zone funds" (ca-540-sched-d-inst-2025::sec::line-1::b05;
 * ca-rtc-2025::sec::s18036::e), so the federal capital gain differs.
 */
function qofFallback(inputs: ResolverInputs, files540: boolean) {
  const keys = qofForm8949FactKeys(getQofInvestmentFacts(inputs.facts));
  return {
    rule: `fallback: Form 540 files (${files540}) and ${keys.length} qualified opportunity fund investment(s) defer or include a gain this year`,
    value: files540 && keys.length > 0,
    triggeredByFactKeys: keys,
    triggeredByDecisionKeys: [FILES_540_KEY],
  };
}

/*
 * An ended trust's capital loss carryover that California figures otherwise
 * (k1LossCarryover.ts). The schedule files while the beneficiary has not stated
 * California's amount, so the return waits for it; the federal amount files nothing.
 */
function trustCarryoverFallback(inputs: ResolverInputs, files540: boolean) {
  const { differs, waitingKeys } = californiaTrustCarryover(inputs);
  return {
    rule: `fallback: Form 540 files (${files540}) and the California capital loss carryover of an ended trust is not the federal one (${differs}) or not stated yet (${waitingKeys.length} K-1s)`,
    value: files540 && (differs || waitingKeys.length > 0),
    triggeredByFactKeys: waitingKeys,
    triggeredByDecisionKeys: [FILES_540_KEY],
  };
}

/*
 * A K-1's capital gain or loss that is not the federal one: Schedule CA line 7a
 * lists "Pass-through gain or loss from partnerships, fiduciaries, S
 * corporations, or LLCs" among the amounts that can differ
 * (ca-540-sched-ca-inst-2025::sec::line-7a-capital-gain-or-loss::b01).
 */
function k1Fallback(inputs: ResolverInputs, files540: boolean) {
  const { differ } = k1GainsAgainstFederal(inputs);
  return {
    rule: `fallback: Form 540 files (${files540}) and ${differ.length} K-1(s) have a California capital gain that is not the federal one`,
    value: files540 && differ.length > 0,
    triggeredByFactKeys: differ,
    triggeredByDecisionKeys: [FILES_540_KEY],
  };
}

/*
 * ca-540-sched-d-inst-2025::sec::purpose::b01: use the schedule "only if there
 * is a difference between your California and federal capital gains and
 * losses". A fact shows one: a California carryover from 2024 that is not the
 * federal carryover (both short and long term), a sale whose California basis
 * is not its federal basis, a capital asset installment sale whose California
 * amounts are not its federal ones (its FTB 3805E gain can differ), a
 * Schedule D-1 section 1231 gain or a K-1's capital gain that is not the
 * federal one, a qualified opportunity fund deferral or inclusion, or an ended
 * trust's carryover. A capital gain alone files nothing. The schedule goes with
 * Form 540.
 */
export function scheduleDCaMustFile(inputs: ResolverInputs): MustFileResolution {
  const files540 = inputs.decisionByKey.get(FILES_540_KEY) === true;
  const federalCarryover = sum(
    ...Object.values(CAPITAL_LOSS_CARRYOVER_KEYS).map((key) => num(inputs, key)),
  );
  const californiaCarryover = num(inputs, CA_CAPITAL_LOSS_CARRYOVER_KEY);
  const differentBases = salesWithBases(inputs).filter(
    (sale) => sale.californiaBasis !== undefined && sale.californiaBasis !== sale.federalBasis,
  );
  const installments = installmentSalesThatDiffer(inputs);
  return resolveMustFile(inputs.decisionByKey, {
    explicitKey: MUST_FILE_KEY,
    fallbacks: [
      {
        rule: `fallback: Form 540 files (${files540}) and the California capital loss carryover ($${californiaCarryover ?? "none"}) is not the federal carryover ($${federalCarryover})`,
        value:
          files540 && californiaCarryover !== undefined && californiaCarryover !== federalCarryover,
        triggeredByFactKeys: [CA_CAPITAL_LOSS_CARRYOVER_KEY],
        triggeredByDecisionKeys: [FILES_540_KEY],
      },
      {
        rule: `fallback: Form 540 files (${files540}) and ${differentBases.length} sale(s) have a California basis that is not the federal basis`,
        value: files540 && differentBases.length > 0,
        triggeredByFactKeys: differentBases.map((sale) => sale.californiaBasisKey),
        triggeredByDecisionKeys: [FILES_540_KEY],
      },
      {
        rule: `fallback: Form 540 files (${files540}) and ${installments.length} capital asset installment sale(s) state California amounts that are not the federal ones`,
        value: files540 && installments.length > 0,
        triggeredByFactKeys: installments,
        triggeredByDecisionKeys: [FILES_540_KEY],
      },
      section1231Fallback(resolveScheduleD1Info(inputs).californiaSection1231Gain, files540),
      qofFallback(inputs, files540),
      trustCarryoverFallback(inputs, files540),
      k1Fallback(inputs, files540),
    ],
  });
}

/*
 * The K-1 holdings whose California gain nobody has stated, and the interests sold
 * whose California basis is not: until then it is
 * not known whether this schedule files, so Schedule CA line 7a asks for them
 * and waits. None when the schedule files for another reason (its line 2 asks
 * them) or when its decision says that California's gains are the federal ones.
 */
export function k1GainsBeforeScheduleD(inputs: ResolverInputs): string[] {
  const decided = typeof inputs.decisionByKey.get(MUST_FILE_KEY) === "boolean";
  if (decided || scheduleDCaMustFile(inputs).value === true) return [];
  return [...k1GainsAgainstFederal(inputs).waiting, ...k1SaleBasesAsked(inputs)];
}
