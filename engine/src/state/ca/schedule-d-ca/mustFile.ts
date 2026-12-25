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
 * DECISION (2026-12-25, by the author, schedule-d-ca-2): line 1(c) is the
 * "cost or adjusted basis of the asset for California purposes"
 * (ca-540-sched-d-inst-2025::sec::line-1::b02). It has to absorb (g).
 * Subtract the two printed amounts (irs-8949-inst-2025::sec::rounding-off-to-whole-dollars::b01).
 * W changes the row, not the cost of the shares sold (IRC 1091(d)).
 */
function correctedBasis(
  { trade, basis, adjustment }: BoxedTrade,
  californiaBasis: number | undefined,
) {
  const { code = "", amount = 0, amountGap, codeGap } = adjustment ?? {};
  const wash = code.includes("W");
  // Even a federal zero cannot tell us the loss on the matched shares at a different cost.
  const differentLoss = wash && californiaBasis !== undefined && californiaBasis !== basis;
  if (CALIFORNIA_CODES.test(code) && !amountGap && !differentLoss && basis !== undefined) {
    const printed = roundDollars(basis) - roundDollars(amount);
    return {
      federalBasis: wash ? basis : printed,
      californiaBasis: wash ? californiaBasis : roundDollars(californiaBasis),
      basis: wash ? printed : (californiaBasis ?? printed),
      adjusted: false,
    };
  }
  const adjusted = differentLoss || (trade.adjustmentAmount ?? 0) !== 0 || amountGap !== undefined;
  const saleGap = differentLoss
    ? `Form 8949 code ${code}: a different California basis needs the California loss on the matched shares.`
    : (codeGap ??
      amountGap ??
      (adjusted && code
        ? `California Schedule D cannot apply Form 8949 code ${code}.`
        : undefined));
  return {
    federalBasis: basis,
    californiaBasis,
    basis: californiaBasis ?? basis,
    adjusted,
    saleGap,
  };
}

/*
 * ca-540-sched-d-inst-2025::sec::line-1::b01, "List each capital asset
 * transaction": every sale on the federal return, with its California basis
 * where a fact states one (::line-1::b02), else the federal basis. The boxed
 * trades and the fact keys are built in one loop (partitionTrades), so index i
 * of each is the same sale.
 */
export function salesWithBases(inputs: ResolverInputs): SaleWithBases[] {
  return inputs.trades.boxed.map((boxed, index) => {
    const factKey = inputs.trades.factKeys[index];
    const californiaBasisKey = californiaBasisKeyOf(factKey);
    const { federalBasis, californiaBasis, basis, adjusted, saleGap } = correctedBasis(
      boxed,
      num(inputs, californiaBasisKey),
    );
    return {
      californiaBasisKey,
      federalBasis,
      californiaBasis,
      sale: {
        description: describeSale(boxed.trade),
        salesPrice: boxed.trade.proceeds,
        basis,
        adjusted,
        ...(isRealEstateSaleRow(factKey) ? realEstateAmounts(boxed, californiaBasis) : { saleGap }),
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
 * ca-540-sched-d-inst-2025::sec::purpose::b01: use the schedule "only if there
 * is a difference between your California and federal capital gains and
 * losses". A fact shows one: a California carryover from 2024 that is not the
 * federal carryover (both short and long term), a sale whose California basis
 * is not its federal basis, a capital asset installment sale whose California
 * amounts are not its federal ones (its FTB 3805E gain can differ), a
 * Schedule D-1 section 1231 gain that is not the federal one, or a qualified
 * opportunity fund deferral or inclusion. A capital gain
 * alone files nothing. The schedule goes with Form 540.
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
    ],
  });
}
