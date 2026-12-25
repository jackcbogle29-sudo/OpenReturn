/*
 * The holding: the owner's answers about one K-1 entity that no K-1 prints.
 * One fact per entity, category k1, keyed by the same id as the entity's K-1
 * fact (scheduleK1.ts). The loss limits (federal/passThrough/limits.ts) read
 * it in the order the law sets: basis, at-risk, passive, excess business loss
 * (irs-1120sk1-inst-2025::sec::additional-information::b01).
 *
 * The limits read owner, materiallyParticipated, the Form 7203 fields (basis
 * at the start, contributions, loans, carried basis losses), the partner's
 * basis at the start, allInvestmentAtRisk, the passive answers (active
 * participation, real estate professional, the net income source),
 * carriedLosses, disposedOfEntirely, disposedToSpouse, partialDisposal and
 * gainOnDisposition. stockAcquiredAs is here for Form 7203's header.
 */

import { isIsoDate } from "./depreciation.js";
import { isK1Section163jAnswers, type K1Section163jAnswers } from "./k1Section163j.js";
import { isPaidByEntity, type PaidByEntity } from "./otherStateTax.js";
import type { PartnerLiabilities } from "./scheduleK1.js";
import type { TradeFactValue } from "./trade.js";

type FactRow = { key: string; value: unknown; category: string };

/*
 * Losses and deductions an S corporation shareholder or a partner could not
 * deduct last year because of the basis limit, by item, positive amounts: last
 * year's Form 7203 Part III column (e), this year's column (b), or the
 * Partner's Basis Worksheet line 15 columns E and B. They keep their character
 * (irs-7203-inst-2025::sec::part-iii::b01) and are carried forward indefinitely
 * (irs-7203-inst-2025::sec::basis-limitations::b01).
 */
export interface K1CarriedBasisLosses {
  /* Line 35. */
  ordinaryBusinessLoss?: number;
  /* Line 36. */
  netRentalRealEstateLoss?: number;
  /* Line 37. */
  otherNetRentalLoss?: number;
  /* Line 38, the short-term part. */
  netShortTermCapitalLoss?: number;
  /* Line 38, the long-term part. */
  netLongTermCapitalLoss?: number;
  /* Line 39. */
  netSection1231Loss?: number;
  /* Line 40. */
  otherLoss?: number;
  /* Line 41. */
  section179Deduction?: number;
  /* Line 42: cash contributions to 60% organizations (Schedule K-1 box 12 code A). */
  cashCharitableContributions?: number;
  /* Line 42: every other kind of contribution (box 12 codes B to G). */
  otherCharitableContributions?: number;
  /* Line 43. */
  investmentInterestExpense?: number;
  /* Line 44. */
  section59eExpenditures?: number;
  /* Line 45. */
  otherDeductions?: number;
  /* Line 46. */
  foreignTaxes?: number;
}

/*
 * A carried passive loss by the activity it came from, with the item names of
 * K1CarriedBasisLosses: the business (box 1), the rental real estate (box 2)
 * and the other rental (box 3) of one K-1 are separate passive activities.
 */
export type K1CarriedPassiveLosses = Pick<
  K1CarriedBasisLosses,
  "ordinaryBusinessLoss" | "netRentalRealEstateLoss" | "otherNetRentalLoss"
>;

/* Losses held back from earlier years, by the limit that held them, positive amounts. */
export interface K1CarriedLosses {
  /* Not allowed by the basis limit, by item (Form 7203 Part III column (b)). */
  basis?: K1CarriedBasisLosses;
  /*
   * Not allowed by the at-risk limit (irs-1120sk1-inst-2025::sec::at-risk-limitations::b03),
   * by item, with the same names as basis. Each item keeps its kind on this
   * year's Form 6198: a box 1 loss on line 1 (irs-6198-inst-2025::sec::part-i-2::b01),
   * and "The remaining portion of each deduction or loss item from the activity
   * is disallowed and must be carried over to next year"
   * (::part-iv-deductible-loss::b02). Last year's Form 6198 shows only the total,
   * so the owner splits it by item from last year's allocation.
   */
  atRisk?: K1CarriedBasisLosses;
  /* Prior-year unallowed passive loss (irs-1120sk1-inst-2025::sec::passive-activity-limitations::b08). Form 8582. */
  passive?: number;
  /*
   * The same loss by activity: last year's Form 8582 Part VII or VIII has a row
   * for each. Asked only when the K-1 has more than one of boxes 1, 2 and 3,
   * since `passive` does not say whose loss it is; the parts add up to `passive`.
   */
  passiveByItem?: K1CarriedPassiveLosses;
}

/* One year of a carried ordinary loss (K1HoldingFactValue.carriedLossYears): positive amounts. */
export interface K1CarriedLossYear {
  year: number;
  loss: number;
  qualified: number;
}

const isNonNegative = (value: unknown): boolean =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isCarriedLossYears = (value: unknown): boolean =>
  value === undefined ||
  (Array.isArray(value) &&
    value.every(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        Number.isInteger((entry as K1CarriedLossYear).year) &&
        isNonNegative((entry as K1CarriedLossYear).loss) &&
        isNonNegative((entry as K1CarriedLossYear).qualified),
    ));

/* What the entity of a sold interest did (K1HoldingFactValue.soldActivity). */
export const K1_SOLD_ACTIVITIES = [
  "business",
  "rental_real_estate",
  "other_rental",
  "investments",
] as const;

/* The sources of passive net income that is treated as nonpassive (K1HoldingFactValue.netIncomeSource). */
export const K1_NET_INCOME_SOURCES = [
  "none",
  "rental_to_nonpassive_activity",
  "nondepreciable_rental",
  "development_rental",
  "significant_participation",
  "equity_financed_lending",
] as const;

export type K1NetIncomeSource = (typeof K1_NET_INCOME_SOURCES)[number];

/*
 * A sale, redemption or other disposal of part of an S corporation
 * shareholder's stock this year (Schedule K-1 item H: fewer shares at the end
 * than at the start). The first Form 7203 figures the stock basis of the
 * shares disposed of at the date of the sale (irs-7203-inst-2025::sec::line-13::b01,
 * ::item-c::b01).
 */
export interface K1PartialDisposal {
  /*
   * The day of the disposal, YYYY-MM-DD. The shareholder holds the shares
   * through that day (26 CFR 1.1377-1(a)(2)(ii)), so they take their share of
   * the year's items for each day up to it.
   */
  date: string;
  /* The basis at the start of the corporation's tax year of the shares disposed of: their part of Form 7203 line 1. */
  basisAtStart: number;
  /* The part of box 16 code D the corporation paid on those shares before the disposal; 0 if none. */
  distributions: number;
}

export interface K1HoldingFactValue {
  /* On a joint return, whose K-1 it is: the shareholder, partner or beneficiary it names. */
  owner?: "taxpayer" | "spouse";
  /*
   * The owner materially participated in the entity's trade or business
   * activities (the seven tests, irs-1120sk1-inst-2025::sec::passive-activity-limitations::b04
   * to ::b07). True makes them nonpassive (::b08). Asked for every K-1 with a
   * trade or business item.
   */
  materiallyParticipated?: boolean;
  /*
   * The owner actively participated in the entity's rental real estate, for
   * the $25,000 special allowance (::b09, ::b10): Form 8582 Part IV. A limited
   * partner cannot (irs-1065k1-inst-2025::sec::passive-activity-limitations::b16),
   * so a partnership K-1 that names a limited partner does not ask.
   */
  activelyParticipated?: boolean;
  /*
   * The owner also actively participated in the year the carried passive loss
   * of that rental real estate arose: "Don't enter a prior-year unallowed loss
   * in column (c) of Part IV unless you actively participated in the activity
   * in both the year the loss arose and the current tax year"
   * (irs-8582-inst-2025::sec::part-iv-2::b01); without it the carried loss is
   * in Part V. Asked when activelyParticipated is true and such a loss is carried.
   */
  activelyParticipatedWhenLossArose?: boolean;
  /*
   * The owner, or on a joint return the spouse, was a real estate professional
   * and materially participated in the entity's rental real estate (::b02):
   * the rental is then nonpassive. Asked for a partnership or an S corporation
   * K-1 with a rental item, and for a K-1 with a rental real estate credit (box
   * 15 codes C to F, federal/3800/sources.ts).
   */
  realEstateProfessional?: boolean;
  /*
   * The owner acquired the interest in the entity before 1990: a passive
   * low-income housing credit then goes on Form 8582-CR Worksheet 2, Part III,
   * "regardless of the date the property was placed in service"; else
   * Worksheet 3 (irs-8582cr-inst-2025::sec::reporting-credits-from-the-activities::b02).
   * Asked for a K-1 with a passive low-income housing credit.
   */
  interestAcquiredBefore1990?: boolean;
  /*
   * The entity's trade or business is trading in financial instruments or
   * commodities (section 475(e)(2)) for its owners' account, not a dealer's
   * sales to customers. Its business income stays in net investment income
   * though the owner materially participates (usc-26-2025::sec::s1411::c-2; the
   * test is made at the entity's level, cfr-26-2025::sec::s1.1411-4::b-2), and
   * it is not a passive activity though the owner does not (businessIsPassive).
   * Absent: not a trading business.
   */
  tradesFinancialInstruments?: boolean;
  /*
   * The owner, or a related person, got the interest in connection with "the
   * performance of substantial services" in an investment business (a carried
   * interest, usc-26-2025::sec::s1061::c-1): the K-1's section 1061 information (box 20
   * code AM) can then turn a long-term gain into a short-term one. False: the owner
   * only put money in. Asked for a K-1 with code AM and a long-term gain.
   */
  receivedForServices?: boolean;
  /*
   * A partnership's or an S corporation's K-1: the part of its net capital gains (Form
   * 1065 boxes 8 and 9a, Form 1120-S boxes 7 and 8a) that is from property of the
   * business itself, such as goodwill, and not from investments; a loss below 0. Form
   * 8960 takes it out for an owner who works in the business
   * (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b01), and Form
   * 461 counts it as the business's. Absent: none of it is known to be.
   */
  businessCapitalGain?: number;
  /*
   * A partnership's or an S corporation's passive activity whose net income is
   * recharacterized as nonpassive
   * (irs-8582-inst-2025::sec::recharacterization-of-passive-income::b01;
   * irs-pub-925-2025::sec::disclosure-requirement::b04, ::b05):
   * - none: none of the sources below;
   * - rental_to_nonpassive_activity: the entity rents property to a trade
   *   or business in which the owner materially participates
   *   (irs-pub-925-2025::sec::rental-of-property-to::b01);
   * - nondepreciable_rental: less than 30% of the unadjusted basis of the
   *   rented property is subject to depreciation (::rental-of-nondepreciable-property::b01);
   * - development_rental: rental incidental to a development activity, sold
   *   at a gain within 12 months of the first rental (::rental-of-property-incidental::b01);
   * - significant_participation: a trade or business the owner took part in
   *   for more than 100 hours without material participation (::significant-participation::b01);
   * - equity_financed_lending: a passive equity-financed lending activity (::totals-1-000::b01).
   * Asked for a K-1 whose passive activity has net income after its carried
   * passive loss, but not a publicly traded partnership's, whose overall gain is
   * nonpassive whatever its source.
   */
  netIncomeSource?: K1NetIncomeSource;
  /*
   * S corporation stock basis at the start of the corporation's tax year (Form
   * 7203 line 1): last year's line 15. Asked when the K-1 has a loss, a
   * deduction, a distribution or a carried basis loss.
   */
  stockBasisAtStart?: number;
  /*
   * Capital contributed or stock bought during the year (Form 7203 line 2), or
   * a partnership interest bought and money or property contributed (the
   * Partner's Basis Worksheet line 2, irs-1065k1-inst-2025::sec::line-2::b01);
   * absent means none.
   */
  capitalContributions?: number;
  /*
   * The balance of the shareholder's loans to the corporation at the start of
   * the year (Form 7203 line 16, column (d)); absent means no loans.
   */
  loanBalanceAtStart?: number;
  /* New loans to the corporation during the year (Form 7203 line 17, column (d)); absent means none. */
  newLoans?: number;
  /*
   * Debt basis of those loans at the start of the year (Form 7203 line 21,
   * column (d)): below the balance when losses reduced it. Asked when the
   * shareholder has loans and stock basis does not cover the losses.
   */
  debtBasisAtStart?: number;
  /* How the stock was acquired (Form 7203 item D). */
  stockAcquiredAs?: "original_shareholder" | "purchased" | "inherited" | "gift" | "other";
  /*
   * Adjusted basis of the partnership interest at the start of the year, its
   * share of liabilities included: the Partner's Basis Worksheet line 1, last
   * year's line 18 (irs-1065k1-inst-2025::sec::line-1::b01). Asked when the
   * K-1 has a loss, a deduction, a distribution or a carried basis loss.
   */
  partnershipBasisAtStart?: number;
  /*
   * Schedule K-1 (Form 8865) only: the partner's share of the partnership's
   * liabilities at the start and the end of the year. Its face prints no such
   * item (the Form 1065 K-1's item K1), and the Partner's Basis Worksheet
   * lines 3a and 3b need both ends (irs-1065k1-inst-2025::sec::line-3a::b01,
   * ::line-3b::b01). Asked when the worksheet runs; an empty object is no share.
   */
  foreignLiabilitiesAtStart?: PartnerLiabilities;
  foreignLiabilitiesAtEnd?: PartnerLiabilities;
  /*
   * All of the investment in the activity is at risk (Form 6198 not needed). The
   * at-risk stage asks for it when the K-1 has a loss or deduction from the activity.
   */
  allInvestmentAtRisk?: boolean;
  /* Losses held back from earlier years, by limit. */
  carriedLosses?: K1CarriedLosses;
  /*
   * The qualified part (QBI) of the ordinary business loss in carriedLosses.basis,
   * a positive amount: the QBI Loss Tracking Worksheet's column I
   * (irs-8995-inst-2025::sec::specific-instructions-2::b01). Losses from before
   * 2018 are not qualified (::determining-your-qualified-business::b03). Asked
   * when a carried ordinary loss is allowed this year.
   */
  carriedQualifiedBusinessLoss?: number;
  /*
   * The carried ordinary loss by the year it arose, the rows of the QBI Loss
   * Tracking Worksheet: each year's loss still carried and its qualified part
   * (0 for a year before 2018). The loss is used oldest year first
   * (cfr-26-2025::sec::s1.199a-3::b-1-iv-A). Asked only when part of the
   * carried loss is allowed this year and part of it is qualified.
   */
  carriedLossYears?: K1CarriedLossYear[];
  /*
   * The qualified part (QBI) of passive or at-risk losses carried from earlier
   * years (carriedLosses.passive / carriedLosses.atRisk), a positive amount
   * (0 if pre-2018 or non-qualified): Form 8995 line 3 / Form 8995-A Schedule C
   * line 2 (irs-8995-inst-2025::sec::line-3::b01; cfr-26-2025::sec::s1.199a-3::b-1-iv).
   */
  carriedPassiveQualifiedBusinessLoss?: number;
  /*
   * The owner disposed of the entire interest this year: a sale of S corporation
   * stock (a redemption or a liquidation of all of it included) or of a
   * partnership interest, or a trust that ended
   * (irs-1120sk1-inst-2025::sec::sale-of-s-corporation-stock::b01). For a
   * partnership it means a fully taxable disposition to an unrelated person,
   * which releases the carried passive losses
   * (irs-8582-inst-2025::sec::former-passive-activities::b02).
   */
  disposedOfEntirely?: boolean;
  /*
   * S corporation: all of the stock went to a spouse, or to a former spouse
   * incident to divorce (section 1041(a)). The losses the basis limit holds
   * back then carry to the spouse (section 1366(d)(2)(B)); after any other
   * disposal of all of the stock they are lost (26 CFR 1.1366-2(a)(6)).
   * Asked when disposedOfEntirely is true and a loss is above the basis.
   */
  disposedToSpouse?: boolean;
  /* S corporation: the disposal of part of the stock this year; asked when the K-1's item H shows fewer shares at the end. */
  partialDisposal?: K1PartialDisposal;
  /*
   * The gain (a loss negative) on that disposition, as the owner reports it on
   * Form 8949: it decides whether the activity has an overall gain or loss
   * (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
   * Asked when disposedOfEntirely is true: of a partner always, of an S
   * corporation shareholder unless the stock went to a spouse. 0 when there is none.
   */
  gainOnDisposition?: number;
  /*
   * What the entity did, for an interest or a part of the stock that was sold and whose
   * K-1 has nothing in boxes 1 to 3 this year: the gain is from its business, its rentals
   * or its investments (cfr-26-2025::sec::s1.469-2t::e-3-ii-A). Only the first two can be
   * passive, and only the first can be free of the tax on net investment income
   * (usc-26-2025::sec::s1411::c-4). Asked while the return has a passive loss, the
   * federal or California's own, or Form 8960 files.
   */
  soldActivity?: (typeof K1_SOLD_ACTIVITIES)[number];
  /*
   * Part of the price of the interest sold this year is paid after the year
   * ends. The gain is then reported as the payments come, "under the installment
   * method" (usc-26-2025::sec::s453::a), and the held-back passive losses are
   * released in the same ratio (usc-26-2025::sec::s469::g-3). Asked with the
   * sale. Absent or false: all of the price was paid this year, or the owner
   * elects out of the method and reports the whole gain now
   * (usc-26-2025::sec::s453::d).
   */
  paidOverTime?: boolean;
  /*
   * The fact keys of the recorded sales behind that gain, the Form 8949 rows
   * that put it on the return (account.<account>.trades.<trade>, trade.ts):
   * gainOnDisposition decides only what the loss limits release, and the K-1
   * waits until these rows add up to it. More than one when the owner bought
   * the interest at different times (a divided holding period,
   * cfr-26-2025::sec::s1.1223-3::a). Asked when gainOnDisposition is a gain or
   * a loss; with 0 there is no row to name.
   */
  dispositionSaleKeys?: string[];
  /*
   * The owner's own sale of a partnership interest: the price and the basis recorded for it
   * leave out the partner's share of the partnership's debts, or none was left on the day
   * of the sale. Absent or false: both have it in them, as the owner is asked to tell the
   * sale. The gain is the same (usc-26-2025::sec::s752::d). Asked when the basis is the
   * worksheet's without that share (federal/passThrough/saleBasis.ts).
   */
  priceLeavesOutDebts?: boolean;
  /*
   * The fact keys of recorded sales that are not of this interest, though the day or the
   * security's name is that of one: the owner's answer when the return holds such a sale
   * and dispositionSaleKeys does not name it (federal/passThrough/brokerSales.ts).
   */
  unrelatedSaleKeys?: string[];
  /* The printed details the owner ruled out, by sale key. A correction can reuse a key. */
  unrelatedSaleDetails?: Record<string, string>;
  /*
   * California return: the net capital gain (a loss negative) on the entity's
   * California Schedule K-1 (100S, 541, 565 or 568), which Schedule D (540)
   * line 2 combines: "Combine gain(s) and loss(es) from all California
   * Schedule(s) K-1" (ca-540-sched-d-inst-2025::sec::line-2-net-gain-or-loss-shown-on-california-schedule-s-k-1-100s-541-565-and-568::b01).
   * Asked when the federal K-1 sends a capital gain or loss to Schedule D: an
   * amount that is not the federal K-1's files Schedule D (540)
   * (state/ca/k1CapitalGain.ts). The amount the K-1 prints, before any loss limit.
   */
  californiaCapitalGain?: number;
  /*
   * California return: the net section 1231 gain or loss of the entity's California
   * Schedule K-1, column (d) of lines 10a and 10b together (565 or 568) or of line 9
   * (100S), signed, before any loss limit. Schedule D-1 line 2 takes it
   * (ca-565-sched-k1-inst-2025::sec::line-10a-and-line-10b-total-gain-and-total-loss-under-irc-section-1231-other-than-due-to-casualty-or-theft::b01).
   * Asked when the federal K-1 has a section 1231 amount (box 10 or box 9): an
   * amount that is not the federal K-1's files Schedule D-1
   * (state/ca/schedule-d-1/k1Rows.ts).
   */
  californiaSection1231Gain?: number;
  /*
   * California return: the unused capital loss of an ended trust or estate that
   * its California Schedule K-1 (541) passes on, line 11b, column (d): short and
   * long term together, a positive amount. Schedule D (540 or 540NR) line 6
   * takes it (ca-541-sched-k1-inst-2025::sec::line-11b-capital-loss-carryover::b01;
   * DECISION schedule-d-ca-2, state/ca/k1LossCarryover.ts). Asked when the
   * federal K-1 has box 11 code C or D.
   */
  californiaCapitalLossCarryover?: number;
  /*
   * California return: the California adjustment, column (c) of the entity's
   * California Schedule K-1, of the items the federal K-1 sends to Schedule E,
   * royalties too: positive when California's amount is more income, negative
   * when less (Schedule CA (540) line 5 column C or B; ca-540-sched-ca-inst-2025::sec::line-5-rental-real-estate-royalties-partnerships-s-corporations-trusts-etc::b01,
   * ::b02). 0 when there is no difference. Asked when the K-1 has a Schedule E
   * item; FTB 3801 takes it when it files (state/ca/3801/californiaK1s.ts).
   */
  californiaScheduleEAdjustment?: number;
  /*
   * California return: column (c) of the interest line of the entity's
   * California Schedule K-1 (ca-565-sched-k1-inst-2025::sec::line-5-interest-income::b01,
   * ca-568-sched-k1-inst-2025::sec::line-5-interest-income::b01,
   * ca-541-sched-k1-inst-2025::sec::line-1-interest::b01,
   * ca-100s-sched-k1-inst-2025::sec::line-4-through-line-8-and-line-10a-portfolio-income-loss::b01), signed as
   * californiaScheduleEAdjustment: negative for interest California does not
   * tax, such as U.S. Treasury interest (Schedule CA (540) line 2 column B,
   * ca-540-sched-ca-inst-2025::sec::line-2-taxable-interest::b01), positive for
   * more income (column C). 0 when there is no difference.
   */
  californiaInterestAdjustment?: number;
  /*
   * California return: the part of the K-1's federally tax-exempt interest that
   * California taxes, such as interest on another state's bonds, a positive
   * amount (Schedule CA (540) line 2 column C, ::line-2-taxable-interest::b03;
   * ca-541-sched-k1-inst-2025::sec::line-14a-tax-exempt-interest::b01). Apart
   * from californiaInterestAdjustment, because one goes in column B and the
   * other in column C. 0 when California taxes none of it.
   */
  californiaTaxExemptInterestAdjustment?: number;
  /*
   * California return: column (c) of the dividend line of the entity's
   * California Schedule K-1 (ca-565-sched-k1-inst-2025::sec::line-6-dividends::b01,
   * ca-541-sched-k1-inst-2025::sec::line-2-dividends::b01), signed the same way:
   * Schedule CA (540) line 3 column B or C. 0 when there is no difference.
   */
  californiaDividendAdjustment?: number;
  /*
   * California return: the tax that the entity paid to other states for this owner,
   * for Schedule S (state/ca/schedule-s/otherStateTaxes.ts). An empty list: none.
   * Always asked of a K-1 with business income, because the return is complete
   * without it.
   */
  otherStateTaxes?: PaidByEntity[];
  /* Form 8990: the entity's statement amounts that no K-1 box prints (k1Section163j.ts). */
  section163j?: K1Section163jAnswers;
}

/*
 * Whether the entity's trade or business (not a rental) is a passive activity
 * of this owner: one "in which you didn't materially participate"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b01), but never
 * "trading personal property for the account of owners of interests in the
 * activities" (::b03 item 5; irs-1120sk1-inst-2025::sec::passive-activity-limitations::b03
 * item 4; cfr-26-2025::sec::s1.469-1t::e-6-i, ::e-6-iii). Undefined while the
 * participation answer is missing.
 */
export function businessIsPassive(holding: K1HoldingFactValue | undefined): boolean | undefined {
  if (holding?.tradesFinancialInstruments === true) return false;
  const participated = holding?.materiallyParticipated;
  return participated === undefined ? undefined : !participated;
}

const HOLDING_PREFIX = "k1.holding.";

/* The same id as the entity's K-1 fact (makeSCorporationK1FactKey and the others). */
export function makeK1HoldingFactKey(entityId: string): string {
  return `${HOLDING_PREFIX}${entityId}`;
}

export function isK1HoldingFactKey(key: string): boolean {
  return (
    key.startsWith(HOLDING_PREFIX) &&
    key.length > HOLDING_PREFIX.length &&
    !key.includes(".", HOLDING_PREFIX.length)
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isOptionalAmount = (value: unknown): boolean =>
  value === undefined || (typeof value === "number" && Number.isFinite(value) && value >= 0);

const isOptionalSigned = (value: unknown): boolean =>
  value === undefined || (typeof value === "number" && Number.isFinite(value));

const isOptionalBoolean = (value: unknown): boolean =>
  value === undefined || typeof value === "boolean";

const isOptionalFactKeys = (value: unknown): boolean =>
  value === undefined ||
  (Array.isArray(value) && value.every((key) => typeof key === "string" && key.length > 0));

/*
 * A repeated reading of a 1099-B writes a new row even if nothing changed.
 * Compare the sale as printed, in a fixed order, rather than the row id.
 */
export function printedSaleDetails(sale: Partial<TradeFactValue>): string {
  const { description, symbol, cusip, quantity, dateAcquired, dateSold, proceeds, costBasis } =
    sale;
  return JSON.stringify([
    description ?? "",
    symbol,
    cusip,
    quantity,
    dateAcquired,
    dateSold,
    proceeds,
    costBasis,
  ]);
}

const AMOUNT_FIELDS = [
  "stockBasisAtStart",
  "capitalContributions",
  "loanBalanceAtStart",
  "newLoans",
  "debtBasisAtStart",
  "partnershipBasisAtStart",
  "carriedQualifiedBusinessLoss",
  "carriedPassiveQualifiedBusinessLoss",
  "californiaTaxExemptInterestAdjustment",
  "californiaCapitalLossCarryover",
] as const;

const SIGNED_FIELDS = [
  "gainOnDisposition",
  "businessCapitalGain",
  "californiaCapitalGain",
  "californiaSection1231Gain",
  "californiaScheduleEAdjustment",
  "californiaInterestAdjustment",
  "californiaDividendAdjustment",
] as const;

/* The items a basis loss is carried by; any other key makes the holding malformed. */
export const CARRIED_BASIS_LOSS_ITEMS = [
  "ordinaryBusinessLoss",
  "netRentalRealEstateLoss",
  "otherNetRentalLoss",
  "netShortTermCapitalLoss",
  "netLongTermCapitalLoss",
  "netSection1231Loss",
  "otherLoss",
  "section179Deduction",
  "cashCharitableContributions",
  "otherCharitableContributions",
  "investmentInterestExpense",
  "section59eExpenditures",
  "otherDeductions",
  "foreignTaxes",
] as const satisfies ReadonlyArray<keyof K1CarriedBasisLosses>;

/* The items a passive loss is carried by. */
export const CARRIED_PASSIVE_LOSS_ITEMS = [
  "ordinaryBusinessLoss",
  "netRentalRealEstateLoss",
  "otherNetRentalLoss",
] as const satisfies ReadonlyArray<keyof K1CarriedPassiveLosses>;

const isAmountsByKey = (value: unknown, keys: ReadonlyArray<string>): boolean =>
  value === undefined ||
  (isRecord(value) &&
    Object.entries(value).every(([key, amount]) => keys.includes(key) && isOptionalAmount(amount)));

const LIABILITY_FIELDS = ["nonrecourse", "qualifiedNonrecourseFinancing", "recourse"] as const;

const isLiabilities = (value: unknown): boolean =>
  value === undefined ||
  (isRecord(value) && LIABILITY_FIELDS.every((field) => isOptionalAmount(value[field])));

/* The three limits a loss can be carried under; any other key makes the holding malformed. */
function isCarriedLosses(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isRecord(value)) return false;
  const { basis, atRisk, passiveByItem, ...others } = value;
  return (
    isAmountsByKey(basis, CARRIED_BASIS_LOSS_ITEMS) &&
    isAmountsByKey(atRisk, CARRIED_BASIS_LOSS_ITEMS) &&
    isAmountsByKey(passiveByItem, CARRIED_PASSIVE_LOSS_ITEMS) &&
    isAmountsByKey(others, ["passive"])
  );
}

const ACQUIRED_AS: ReadonlyArray<unknown> = [
  undefined,
  "original_shareholder",
  "purchased",
  "inherited",
  "gift",
  "other",
];

const BOOLEAN_FIELDS = [
  "disposedToSpouse",
  "materiallyParticipated",
  "activelyParticipated",
  "activelyParticipatedWhenLossArose",
  "realEstateProfessional",
  "interestAcquiredBefore1990",
  "tradesFinancialInstruments",
  "receivedForServices",
  "allInvestmentAtRisk",
  "disposedOfEntirely",
  "paidOverTime",
  "priceLeavesOutDebts",
] as const;

const isPartialDisposal = (value: unknown): boolean =>
  value === undefined ||
  (isRecord(value) &&
    isIsoDate(value.date) &&
    typeof value.basisAtStart === "number" &&
    isOptionalAmount(value.basisAtStart) &&
    typeof value.distributions === "number" &&
    isOptionalAmount(value.distributions));

function isHolding(value: unknown): value is K1HoldingFactValue {
  if (!isRecord(value)) return false;
  return (
    (value.owner === undefined || value.owner === "taxpayer" || value.owner === "spouse") &&
    AMOUNT_FIELDS.every((field) => isOptionalAmount(value[field])) &&
    SIGNED_FIELDS.every((field) => isOptionalSigned(value[field])) &&
    isOptionalFactKeys(value.dispositionSaleKeys) &&
    isOptionalFactKeys(value.unrelatedSaleKeys) &&
    (value.unrelatedSaleDetails === undefined ||
      (isRecord(value.unrelatedSaleDetails) &&
        Object.values(value.unrelatedSaleDetails).every((entry) => typeof entry === "string"))) &&
    BOOLEAN_FIELDS.every((field) => isOptionalBoolean(value[field])) &&
    ACQUIRED_AS.includes(value.stockAcquiredAs) &&
    (value.soldActivity === undefined ||
      (K1_SOLD_ACTIVITIES as ReadonlyArray<unknown>).includes(value.soldActivity)) &&
    (value.netIncomeSource === undefined ||
      (K1_NET_INCOME_SOURCES as ReadonlyArray<unknown>).includes(value.netIncomeSource)) &&
    isCarriedLosses(value.carriedLosses) &&
    isLiabilities(value.foreignLiabilitiesAtStart) &&
    isLiabilities(value.foreignLiabilitiesAtEnd) &&
    isCarriedLossYears(value.carriedLossYears) &&
    isPartialDisposal(value.partialDisposal) &&
    (value.otherStateTaxes === undefined ||
      (Array.isArray(value.otherStateTaxes) && value.otherStateTaxes.every(isPaidByEntity))) &&
    isK1Section163jAnswers(value.section163j)
  );
}

/* Each holding fact whose fields have their types, by key; a malformed one is listed. */
export function readK1HoldingFacts(facts: ReadonlyArray<FactRow>): {
  holdings: Map<string, K1HoldingFactValue>;
  malformedKeys: string[];
} {
  const rows = facts.filter((fact) => fact.category === "k1" && isK1HoldingFactKey(fact.key));
  return {
    holdings: new Map(
      rows
        .filter((row) => isHolding(row.value))
        .map((row) => [row.key, row.value as K1HoldingFactValue]),
    ),
    malformedKeys: rows.filter((row) => !isHolding(row.value)).map((row) => row.key),
  };
}
