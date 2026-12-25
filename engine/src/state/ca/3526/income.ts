/*
 * FTB 3526 line 4a and the Who Must File exception's income tests, in
 * California amounts. ca-3526-inst-2025::sec::line-4a::b01: "income (not
 * derived in the ordinary course of a trade or business) from interest,
 * dividends, annuities, and royalties ... investment income reported to you on
 * Schedules K-1 (100S, 541, 565, or 568), and net investment income from an
 * estate or trust."
 */

import {
  CA_MISC_DEDUCTION_KEYS,
  isDividendFactKey,
  isInterestFactKey,
  isTradeFact,
  readCaScheduleCaStatedAmounts,
  readInstallmentSaleFacts,
  rentalsOnReturn,
  type RentalFactValue,
} from "../../../facts/index.js";
import type { TaxFactRow } from "../../../facts/rows.js";
import { form6781AmountKeys } from "../../../federal/6781/resolveInfo.js";
import { investmentIncomeAboveBoxes } from "../../../federal/passThrough/investmentIncome.js";
import { entityTitle, type PassThroughEntity } from "../../../federal/passThrough/items.js";
import { ptpNetIncome } from "../../../federal/passThrough/ptpInvestmentIncome.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import {
  entitiesOnReturn,
  k1ItemsWithRoute,
  limitContextOf,
  receivedAmounts,
  receivedOnReturn,
  type Receipt,
} from "../../../federal/passThrough/receipts.js";
import { itemsWithRoute } from "../../../federal/passThrough/routing.js";
import {
  k1RoyaltiesOnReturn,
  k1RoyaltyExpenses,
  type K1RoyaltyProperty,
} from "../../../federal/passThrough/royalties.js";
import { tradingItemsOf } from "../../../federal/passThrough/tradingResults.js";
import { spousePropertiesOnReturn } from "../../../federal/rentals/passive.js";
import {
  k1AmountsGap,
  netIncomeOrLoss,
  rentalDepreciationGap,
} from "../../../federal/schedule-e/lines.js";
import { boxNotKnown, exchangeRateGap } from "../../../incomeInDollars.js";
import { roundDollars, sum } from "../../../money.js";
import {
  factsInCategory,
  filingStatusOf,
  missingInputs,
  num,
  sumInvestmentBox,
  type ResolverInputs,
} from "../../../resolverInputs.js";
import { californiaK1s } from "../3801/californiaK1s.js";
import { californiaLimitsOnReturn } from "../3801/californiaLimits.js";
import { k1PortfolioDifferences } from "../schedule-ca/k1Differences.js";
import { exemptInterestAnswer } from "../schedule-ca/statedAdjustments.js";

/* An amount, or the keys it waits on, or why the engine cannot figure it. */
export interface Figured {
  amount?: number;
  waitsOn: string[];
  gap?: string;
}

const known = (amount: number): Figured => ({ amount, waitsOn: [] });

/*
 * FTB 3526 line 1 takes the K-1's California investment interest. Lines
 * 4b and 5 take a trading fund's gains and losses separately (4952-1,
 * ca-565-sched-k1-inst-2025::sec::line-20a-and-line-20b-investment-income-and-investment-expenses::b01).
 * Stop where the Form 4952 amount would use a different deduction or
 * require a new division of trading gains and expenses.
 */
export function k1InvestmentHolds(inputs: ResolverInputs) {
  const interest = (entity: PassThroughEntity) =>
    itemsWithRoute(entity, "form_4952_line_1").length > 0;
  const trading = (entity: PassThroughEntity) => tradingItemsOf(entity).length > 0;
  const holds: { interest?: Figured; trading?: Figured } = {};
  if (!entitiesOnReturn(inputs).some((entity) => interest(entity) || trading(entity))) return holds;
  for (const { entity, limit } of californiaLimitsOnReturn(inputs)) {
    if (limit.kind !== "allowed") {
      const hold =
        limit.kind === "unsupported"
          ? { waitsOn: [], gap: limit.reason }
          : { waitsOn: limit.factKeys };
      if (interest(entity)) holds.interest ??= hold;
      if (trading(entity)) holds.trading ??= hold;
      continue;
    }
    if (!trading(entity)) continue;
    const total = (items: PassThroughEntity["items"], sign: number) =>
      sum(
        ...tradingItemsOf({ ...entity, items })
          .filter((item) => sign * (item.amount ?? 0) > 0)
          .map((item) => roundDollars(item.amount)),
      );
    if ([1, -1].some((sign) => total(limit.allowed, sign) !== total(limit.federal, sign))) {
      holds.trading = {
        waitsOn: [],
        gap: `${entityTitle(entity)}: California's trading gains or losses differ from Form 4952. FTB 3526 needs the fund's California split of investment income and expenses.`,
      };
    }
  }
  return holds;
}

/* A trust's box 5 other portfolio income: the part of Schedule E Part III that is investment income. */
const TRUST_PORTFOLIO_TYPE = "other_portfolio_income";

/* What the K-1s send to one route, as a Figured amount; a filter keeps some item types. */
function fromReceipt(receipt: Receipt, keep: (type: string) => boolean = () => true): Figured {
  if (receipt.kind === "unsupported") return { waitsOn: [], gap: receipt.reason };
  if (receipt.kind === "waiting") return { waitsOn: receipt.factKeys };
  const amounts = receipt.items
    .filter(({ item }) => keep(item.type))
    .map(({ item }) => item.amount ?? 0);
  return known(sum(...amounts));
}

/* Each Figured part added: the first gap wins, then any wait. */
export function addFigured(...parts: Figured[]): Figured {
  const gap = parts.find((part) => part.gap !== undefined)?.gap;
  if (gap !== undefined) return { waitsOn: [], gap };
  const waitsOn = parts.flatMap((part) => part.waitsOn);
  if (waitsOn.length > 0 || parts.some((part) => part.amount === undefined)) return { waitsOn };
  return known(sum(...parts.map((part) => part.amount)));
}

/* The royalty properties of this return (Schedule E Part I, type 6). */
function royaltyProperties(inputs: ResolverInputs) {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  return rentalsOnReturn(inputs.facts, joint).properties.filter(
    ({ value }) => value.propertyType === "royalties",
  );
}

/*
 * Portfolio royalties are property held for investment
 * (ca-3526-inst-2025::sec::line-1::b03: "Portfolio income includes income ...
 * from interest, dividends, annuities, royalties"). A royalty from a trade or
 * business (passive or nonpassive) is not; the royalty waits on its answer.
 */
function royaltyIncome(property: { key: string; value: RentalFactValue }): Figured {
  const activity = property.value.royaltyActivity;
  if (activity === undefined) return { waitsOn: [property.key] };
  if (activity !== "portfolio") return known(0);
  return known(sum(roundDollars(property.value.royaltiesReceived)));
}

/*
 * Line 5: the Schedule E expenses of a portfolio royalty (line 20, depletion
 * included) are "allowed deductions ... directly connected with the production
 * of investment income" (ca-3526-inst-2025::sec::line-5::b01, ::b02: "a form or
 * schedule other than federal Schedule A").
 */
function royaltyExpenses(property: { key: string; value: RentalFactValue }): Figured {
  const value = property.value;
  if (value.royaltyActivity === undefined) return { waitsOn: [property.key] };
  if (value.royaltyActivity !== "portfolio") return known(0);
  const gap = rentalDepreciationGap(value);
  if (gap !== undefined) return { waitsOn: [], gap };
  const net = netIncomeOrLoss(value);
  if (net === undefined) return { waitsOn: [property.key] };
  const income = sum(roundDollars(value.rentsReceived), roundDollars(value.royaltiesReceived));
  return known(income - net);
}

const isPartIIItem = (entity: PassThroughEntity) =>
  itemsWithRoute(entity, "schedule_e_part_ii").some((item) => (item.amount ?? 0) !== 0);

/*
 * A K-1's royalties, at the California amount of its Schedule K-1 (100S, 565 or
 * 568): the federal amount with column (c)
 * (ca-565-sched-k1-inst-2025::sec::line-7-royalties::b01). The holding states one
 * column (c) amount for every Schedule E item, so a difference on a K-1 with
 * more than royalties cannot be placed.
 */
function k1RoyaltyIncome({ value, entity }: K1RoyaltyProperty): Figured {
  if (value.k1Hold?.kind === "waits") return { waitsOn: value.k1Hold.factKeys };
  const gap = k1AmountsGap(value);
  if (gap !== undefined) return { waitsOn: [], gap };
  const adjustment = roundDollars(entity.holding?.californiaScheduleEAdjustment);
  if (adjustment === undefined) return { waitsOn: [entity.holdingKey] };
  if (adjustment !== 0 && isPartIIItem(entity)) {
    return {
      waitsOn: [],
      gap: `${entityTitle(entity)}: its California Schedule E adjustment is stated in one amount for the royalties and the business or rental income together, so form FTB 3526 line 4a cannot take the royalties' part.`,
    };
  }
  return known(sum(value.royaltiesReceived, adjustment));
}

export const portfolioRoyalties = (inputs: ResolverInputs): Figured =>
  addFigured(
    known(0),
    ...royaltyProperties(inputs).map(royaltyIncome),
    ...k1RoyaltiesOnReturn(inputs).map(k1RoyaltyIncome),
  );

export const portfolioRoyaltyExpenses = (inputs: ResolverInputs): Figured =>
  addFigured(
    known(0),
    ...royaltyProperties(inputs).map(royaltyExpenses),
    ...k1RoyaltiesOnReturn(inputs).map(k1RoyaltyExpenses),
  );

/*
 * The Schedule CA (540) line 2 differences the taxpayer states: column B, U.S.
 * obligations other than 1099-INT box 3; column C, the interest California
 * taxes and federal law does not (another state's bonds,
 * ca-540-sched-ca-inst-2025::sec::line-2-taxable-interest::b03). The
 * 1099-INT box 3 interest is left out of line 4a from the start. Column C
 * waits for its answer on a return with tax-exempt interest.
 */
function statedInterestDifference(inputs: ResolverInputs): Figured {
  const waitsOn = missingInputs(exemptInterestAnswer(inputs));
  if (waitsOn.length > 0) return { waitsOn };
  const stated = readCaScheduleCaStatedAmounts(inputs.facts);
  return known(sum(stated?.additions["2b"]) - sum(stated?.subtractions["2b"]));
}

/* Form 1099-INT box 1 and the OID of taxable bonds, with a form whose amount is not known (incomeForForms.ts). */
function taxableInterest(inputs: ResolverInputs): Figured {
  const unknown = factsInCategory(inputs, "investment_income").filter(
    (row) => isInterestFactKey(row.key) && boxNotKnown(row.value, "box1"),
  );
  if (unknown.length === 0) return known(sumInvestmentBox(inputs, "box1", isInterestFactKey));
  const gap = unknown.map((row) => exchangeRateGap(row.value)).find((each) => each !== undefined);
  return { waitsOn: [], gap };
}

/*
 * The K-1s' California differences in interest and dividends: line 4a takes the
 * amounts of "Schedules K-1 (100S, 541, 565, or 568)".
 */
function k1Difference(inputs: ResolverInputs): Figured {
  const { interest, dividends } = k1PortfolioDifferences(inputs);
  const parts = [interest, dividends].map(({ difference, waitingKeys }): Figured =>
    difference === "waits"
      ? { waitsOn: waitingKeys }
      : known(difference.addition - difference.subtraction),
  );
  return addFigured(...parts);
}

/*
 * "Also, include on line 4a ... net passive income from a passive activity of a
 * publicly traded partnership" (ca-3526-inst-2025::sec::line-4a::b01): the net gain
 * portion in California amounts, after California's own carried loss
 * (3801/californiaK1s.ts).
 */
function publiclyTradedIncome(inputs: ResolverInputs): Figured {
  const traded = entitiesOnReturn(inputs).filter(isPubliclyTraded);
  const k1s = californiaK1s(inputs.facts, traded, limitContextOf(inputs));
  const gap = k1s.gap ?? k1s.worksheetGap;
  if (gap !== undefined || k1s.waitingKeys.length > 0) return { waitsOn: k1s.waitingKeys, gap };
  const netGains = k1s.activities.filter((activity) => activity.ptpNetGain === true);
  return known(sum(...netGains.map((activity) => activity.californiaNet)));
}

/*
 * Line 4a: Form 1099-INT box 1 and Form 1099-DIV box 1a (California has no
 * qualified-dividend split), the interest, ordinary dividends and trust
 * portfolio income the K-1s send to the return with their California
 * differences, the rest of the investment income the K-1s state, the net income
 * of a publicly traded partnership, portfolio royalties, and the stated
 * California interest differences.
 */
export function californiaGrossInvestmentIncome(inputs: ResolverInputs): Figured {
  return addFigured(
    taxableInterest(inputs),
    known(sumInvestmentBox(inputs, "box1a", isDividendFactKey)),
    fromReceipt(receivedOnReturn(inputs, "interest_list")),
    fromReceipt(receivedOnReturn(inputs, "dividend_list")),
    fromReceipt(
      receivedOnReturn(inputs, "schedule_e_part_iii"),
      (type) => type === TRUST_PORTFOLIO_TYPE,
    ),
    fromReceipt(receivedOnReturn(inputs, "schedule_1_line_8z")),
    fromReceipt(investmentIncomeAboveBoxes(inputs)),
    publiclyTradedIncome(inputs),
    k1Difference(inputs),
    portfolioRoyalties(inputs),
    statedInterestDifference(inputs),
  );
}

/*
 * A K-1 sends a capital gain, other portfolio income, the rest of its
 * investment income or a publicly traded partnership's net income: investment
 * income other than interest or dividends. A capital loss carryover is no income.
 */
function k1OtherInvestmentIncome(inputs: ResolverInputs): boolean {
  const gains = [
    ...k1ItemsWithRoute(inputs, "schedule_d_line_5"),
    ...k1ItemsWithRoute(inputs, "schedule_d_line_12"),
    ...k1ItemsWithRoute(inputs, "schedule_1_line_8z"),
    ...k1ItemsWithRoute(inputs, "schedule_e_part_iii").filter(
      (item) => item.type === TRUST_PORTFOLIO_TYPE,
    ),
  ];
  const other = [investmentIncomeAboveBoxes(inputs), ptpNetIncome(inputs)].flatMap(receivedAmounts);
  return other.length > 0 || gains.some((item) => (item.amount ?? 0) !== 0);
}

/* A royalty that is, or may be, portfolio income. */
function hasPortfolioRoyalty(inputs: ResolverInputs): boolean {
  const own = royaltyProperties(inputs).some(
    ({ value }) => value.royaltyActivity === undefined || value.royaltyActivity === "portfolio",
  );
  return own || k1RoyaltiesOnReturn(inputs).length > 0;
}

/*
 * The exception's first bullet: "Your only investment income was from interest
 * or dividends" (ca-3526-inst-2025::sec::b-who-must-file::b01). A sale of
 * investment property, a capital gain distribution (1099-DIV box 2a), a
 * section 1256 contract or straddle (Form 6781), a capital asset installment
 * sale, a K-1's capital gain or other trust investment income, and a portfolio
 * royalty each break it.
 */
export function onlyInterestOrDividendIncome(inputs: ResolverInputs): boolean {
  const trades = factsInCategory(inputs, "investment_income").filter((row) =>
    isTradeFact(row as TaxFactRow),
  );
  const installmentSale = readInstallmentSaleFacts(inputs.facts).sales.some(
    ({ value }) => value.use === "capital_asset",
  );
  return (
    trades.length === 0 &&
    sumInvestmentBox(inputs, "box2a", isDividendFactKey) === 0 &&
    form6781AmountKeys(inputs).length === 0 &&
    !installmentSale &&
    !k1OtherInvestmentIncome(inputs) &&
    !hasPortfolioRoyalty(inputs)
  );
}

/*
 * The exception's second bullet: "no other deductible expenses connected with
 * the production of interest or dividends". California still deducts
 * investment fees (Schedule CA (540) Part II line 21), which federal law does not.
 */
export function hasOtherInvestmentExpenses(
  inputs: ResolverInputs,
  investmentExpenses: number | undefined,
): boolean {
  const fees = num(inputs, CA_MISC_DEDUCTION_KEYS.investmentFees) ?? 0;
  return investmentExpenses !== 0 || fees > 0;
}
