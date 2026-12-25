/*
 * Answers that a K-1 makes the return wait for and that are facts of their own,
 * outside the K-1 and its holding. Some are asked once for the whole return.
 */

import {
  BUSINESS_INTEREST_LIMIT_KEY,
  CA_PAYMENT_KEYS,
  CA_PTE_CREDIT_CARRYOVER_KEY,
  CA_PTE_CREDIT_CARRYOVER_SMLLC_KEY,
  CA_RETURN_AMOUNT_KEYS,
  caCaliforniaAmountKey,
  FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
  FOREIGN_TAX_CREDIT_KEYS,
  GENERAL_BUSINESS_CREDIT_KEYS,
  k1EntityIdOf,
  makeCaPteElectiveCreditFactKey,
  makeK1BiodieselCreditKey,
  makeK1LowIncomeHousingRecaptureFactKey,
  makeK1RentalTradeOrBusinessKey,
  makeSelfEmployedHealthPlanFactKey,
  makeTaxNotCreditableKey,
  NET_INVESTMENT_INCOME_KEYS,
  RENTAL_KEYS,
  scheduleK3Of,
  SECTION_1231_KEYS,
  SECTION_1256_CARRYBACK_KEY,
  type BusinessInterestLimitFactValue,
  type CaStatedAmountLine,
} from "../facts/index.js";
import { isForeignPartnership, OVERLAP_ROUTES } from "../federal/passThrough/foreign1099Overlap.js";
import { roleOf } from "../federal/passThrough/itemTypes.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import { SCHEDULE_E_ROUTES } from "../state/ca/k1California.js";
import {
  amountsOf,
  entityWord,
  has,
  holdingKeyOf,
  isShareholder,
  isTrust,
  itemsOfType,
  itemsOnRoute,
  listed,
  ofHolding,
  type Counts,
  type HeldK1,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

type More = Pick<QuestionRule, "always">;

/* A fact of the whole return that counts no amount of a K-1: the first K-1 that raises it asks it. */
export const ofReturn = (
  key: string,
  open: QuestionRule["open"],
  text: QuestionRule["text"],
  more: More = {},
): QuestionRule => ofK1Fact(() => key, open, text, more);

/*
 * An answer about an amount of every K-1 on the return, or about each such K-1:
 * the first one that has it asks, and the answer goes out of date with any of
 * them (rule.ts CountedAnswer). `part`: the field of the fact that is this answer.
 */
export const ofTotal = (
  key: string,
  counts: Counts,
  text: QuestionRule["text"],
  {
    open = () => true,
    part,
    ...more
  }: More &
    Partial<Pick<QuestionRule, "open">> & {
      part?: string;
    } = {},
): QuestionRule => ({
  ...ofReturn(key, (k1) => counts(k1).length > 0 && open(k1), text, more),
  counted: { keys: () => [key], counts, ...(part && { fields: [part] }) },
});

/* A fact of one K-1. `counts`: what of the K-1 it is about, when it is about its amounts. */
const ofK1Fact = (
  factKey: (k1: HeldK1) => string,
  open: QuestionRule["open"],
  text: QuestionRule["text"],
  { counts, ...more }: More & { counts?: Counts } = {},
): QuestionRule => ({
  fields: ["whole_fact"],
  factKey,
  open,
  whenStopped: true,
  text,
  ...more,
  ...(counts && { counted: { keys: (k1: HeldK1) => [factKey(k1)], counts } }),
});

const entityIdOf = ({ entity: { key } }: HeldK1) => k1EntityIdOf(key) ?? key;

const recaptureKey = (kind: "section_42j5" | "other") => (k1: HeldK1) =>
  makeK1LowIncomeHousingRecaptureFactKey(entityIdOf(k1), kind);

const healthPlanKey = (k1: HeldK1) => makeSelfEmployedHealthPlanFactKey(entityIdOf(k1));

const RECAPTURE =
  "The K-1 takes back part of a low-income housing credit from earlier years. For the building it names: its address, its identification number (BIN) and the date it was placed in service, the credit you got from it in each earlier year, and any part of those credits that you could not use. The statement and your K-1s of those years show them.";

const interestLimitAmounts = itemsOfType(
  "excess_business_interest_expense",
  "excess_taxable_income",
  "excess_business_interest_income",
);

/* The return's Form 8990 answers so far. */
const limitAnswers = (k1: K1Case) =>
  (k1.valueOf(BUSINESS_INTEREST_LIMIT_KEY) ?? {}) as BusinessInterestLimitFactValue;
const receiptsKnown = (answers: BusinessInterestLimitFactValue) =>
  answers.averageAnnualGrossReceipts !== undefined && answers.taxShelter !== undefined;

/* On the K-1 itself, or on its Schedule K-3 alone. */
const foreignTax: Counts = (k1) => [
  ...itemsOfType("foreign_tax_paid")(k1),
  ...(scheduleK3Of(k1.entity.k1)?.foreignIncome ?? []).flatMap(({ foreignTax: tax = 0 }) =>
    tax > 0 ? [tax] : [],
  ),
];

/* A business the owner works in, whose income is not net investment income. */
export const worksInBusiness = ({ holding }: HeldK1) =>
  holding.materiallyParticipated === true && holding.tradesFinancialInstruments !== true;

/* A sale of a business the owner works in, for Form 8960 line 5c (8960/statedAnswers.ts). */
const soldOwnBusiness = (k1: HeldK1) =>
  worksInBusiness(k1) &&
  (k1.holding.disposedOfEntirely === true || k1.holding.partialDisposal !== undefined);
const saleOfOwnBusiness: Counts = (k1) =>
  soldOwnBusiness(k1) ? [holdingKeyOf(k1), k1.holding.gainOnDisposition] : [];

/* One answer for all such sales, so the question names each business. */
const aboutSalesOfBusinesses = ({ onReturn }: K1Case) => {
  const names = onReturn.filter(soldOwnBusiness).map(({ entity }) => entity.name);
  const several = names.length > 1;
  return `You worked in ${listed(names)} and sold your interest${several ? " in each" : ""}, and most of such a gain is free of the 3.8% tax on investment income. Suppose that ${several ? "each business" : "the business"} had sold everything it owns at market value just before your sale. How much of your gain or loss${several ? ", over all these sales," : ""} would come from its operating business, and how much from other things, such as stocks, bonds or property it rents out? The business or its accountant can tell you.`;
};

/* The K-1's amounts on these lines of the return, the losses carried from earlier years included. */
const onLines =
  (routes: ReadonlyArray<Route>): Counts =>
  ({ entity }) =>
    amountsOf(routes.flatMap((route) => itemsWithRoute(entity, route)));

const mayBeOnA1099: Counts = (k1) =>
  isForeignPartnership(k1.entity) ? onLines(OVERLAP_ROUTES)(k1) : [];

/*
 * This year's income of the K-1 from a business, a rental or a royalty: what
 * California's elective tax and withholding, and another state's tax, are on.
 * Box 5 of a trust's K-1 is part of it: "royalties, annuities, and other income"
 * (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01).
 */
export const businessIncome = itemsOnRoute(...SCHEDULE_E_ROUTES, "form_4797_line_2");

/*
 * California's estimated payments count the payers, not their distributions
 * or income (ca-540-inst-2025::sec::line-72-2025-california-estimated-tax-and-other-payments::b01).
 */
const paidByEntity: Counts = (k1) =>
  isTrust(k1) || isShareholder(k1) ? [k1.entity.key, k1.entity.ein] : [];

/*
 * Income, deductions and the limits that can change the owner's taxable share
 * (usc-26-2025::sec::s41::g) or a reasonable allocation of taxes to investment income
 * (irs-8960-inst-2025::sec::line-9b-state-local-and-foreign-income-tax::b02).
 */
export const taxableShare: Counts = ({ entity, holding }) => [
  ...amountsOf(entity.items.filter(({ type }) => ["income", "deduction"].includes(roleOf(type)))),
  ...amountsOf(entity.priorYearItems),
  holding.carriedLosses?.passive,
  holding.materiallyParticipated,
  holding.tradesFinancialInstruments,
  holding.businessCapitalGain,
  holding.partnershipBasisAtStart,
  holding.stockBasisAtStart,
  holding.allInvestmentAtRisk,
  entity.stockBasis,
  entity.atRisk,
  entity.dispositionSaleGain,
];

const creditAmounts = (k1: HeldK1, credit: string) =>
  amountsOf(
    k1.entity.items.filter(({ type, detail }) => type === "business_credit" && detail === credit),
  );

/* A net gain goes on to Schedule D, line 11; the rest is ordinary (4797/lines.ts). */
const BUSINESS_PROPERTY: ReadonlyArray<Route> = [
  "form_4797_line_2",
  "form_4797_line_10",
  "form_4684_line_34",
];

/*
 * The lines of Schedule CA (540NR) that a K-1 reaches: column E is the taxpayer's
 * to state, "The California source amounts in column (e) will help you"
 * (ca-541-sched-k1-inst-2025::sec::specific-line-instructions::b01;
 * ca-565-sched-k1-inst-2025::sec::c-reporting-information-from-columns-d-and-e::b02).
 */
const NONRESIDENT_LINES: ReadonlyArray<
  [line: CaStatedAmountLine, routes: ReadonlyArray<Route>, what: string]
> = [
  ["2b", ["interest_list"], "interest"],
  ["3b", ["dividend_list"], "dividends"],
  [
    "7a",
    [
      "schedule_d_line_5",
      "schedule_d_line_12",
      "schedule_d_line_5_carryover",
      "schedule_d_line_12_carryover",
      "form_6781_line_1",
      ...BUSINESS_PROPERTY,
    ],
    "capital gains and losses, with a net gain on business property that is on Schedule D",
  ],
  [
    "b4",
    BUSINESS_PROPERTY,
    "gains and losses on business property that are taxed as ordinary income (line 4 of Schedule 1, with no gain that is on Schedule D)",
  ],
  ["b5", SCHEDULE_E_ROUTES, "rental, royalty, partnership, S corporation, trust and estate income"],
  ["b8c", ["schedule_1_line_8c"], "canceled debt"],
  ["b8z", ["schedule_1_line_8z"], "other income (line 8z of Schedule 1)"],
  ["c24k", ["schedule_1_line_24k"], "deductions that a trust or an estate passed on when it ended"],
];
const nonresidentRules = NONRESIDENT_LINES.map(([line, routes, what]): QuestionRule =>
  ofTotal(
    caCaliforniaAmountKey(line),
    onLines(routes),
    `You did not live in California for the whole year, so its tax counts only your income from California and what you got while you lived there. Of all the ${what} on your return, how much is that? Column (e) of the California Schedule K-1 shows this K-1's part. Give a loss as a negative amount; 0 if none.`,
  ),
);

/*
 * What the California K-1 passes on besides its columns: the elective tax credit
 * and other states' taxes on the other credits line
 * (ca-565-sched-k1-inst-2025::sec::line-15f-other-credits::b02, ::b05;
 * ca-541-sched-k1-inst-2025::sec::line-13d-other-credits::b02), and withholding on
 * a Form 592-B (ca-565-sched-k1-inst-2025::sec::line-15a-total-withholding::b01).
 * Each lowers the tax, and the return is complete without it: always asked.
 */
const creditKeyOf = (k1: HeldK1) => makeCaPteElectiveCreditFactKey(entityIdOf(k1));
const CALIFORNIA_CREDIT_RULES: ReadonlyArray<QuestionRule> = [
  ofK1Fact(
    creditKeyOf,
    (k1) =>
      k1.california &&
      businessIncome(k1).length > 0 &&
      (k1.waits(creditKeyOf(k1)) || k1.valueOf(creditKeyOf(k1)) === undefined),
    "Does the California Schedule K-1 or its statement show a pass-through entity elective tax credit, and how much? If you file separately, either spouse can claim it or you can split it equally. How much are you claiming here (0 if none)? Did you receive it through a single-member LLC that is disregarded for tax purposes?",
    { always: true, counts: businessIncome },
  ),
  /* FTB 3804-CR line 2, which waits for it once a K-1 has the credit. */
  ofReturn(
    CA_PTE_CREDIT_CARRYOVER_KEY,
    () => true,
    "Was a part of last year's pass-through entity elective tax credit left over? Last year's California form FTB 3804-CR shows it in Part II, line 5. 0 if none, or if you had no such form.",
  ),
  ofReturn(
    CA_PTE_CREDIT_CARRYOVER_SMLLC_KEY,
    () => true,
    "Did you get the elective tax credit that was left over from last year through an LLC that you own alone?",
  ),
  ofHolding(
    ["otherStateTaxes"],
    (k1) =>
      k1.california && businessIncome(k1).length > 0 && k1.holding.otherStateTaxes === undefined,
    (k1) =>
      `Does the K-1, or a statement with it, show income tax that ${entityWord(k1)} paid to another state for you? It can lower your California tax. For each state: how much tax, and on how much income? If it shows nothing like that, the answer is no.`,
    {
      always: true,
      whenStopped: true,
      counted: {
        keys: (k1) => [holdingKeyOf(k1)],
        fields: ["otherStateTaxes"],
        counts: businessIncome,
      },
    },
  ),
  ofTotal(
    CA_RETURN_AMOUNT_KEYS.withholding592B,
    businessIncome,
    "Did you get a Form 592-B for 2025? It shows California tax that was withheld for you, by a partnership for example. How much in total, over all of them? 0 if you got none.",
    {
      always: true,
      open: (k1) =>
        k1.california && k1.valueOf(CA_RETURN_AMOUNT_KEYS.withholding592B) === undefined,
    },
  ),
];

export const RETURN_RULES: ReadonlyArray<QuestionRule> = [
  ofK1Fact(
    (k1) => GENERAL_BUSINESS_CREDIT_KEYS.k1Research(k1.entity.key),
    () => true,
    "This K-1 has a research credit. Did you and the business each have average yearly sales of $50 million or less in the three years before 2025? And how much of your taxable income for 2025 comes from this business?",
    { counts: (k1) => [...creditAmounts(k1, "research"), ...taxableShare(k1)] },
  ),
  ofK1Fact(
    (k1) => makeK1BiodieselCreditKey(k1.entity.key),
    () => true,
    "This K-1 has a biodiesel credit. Does the attached statement say that a part of it is for sustainable aviation fuel, and how much (0 if none)? Does it give a number of gallons and a yearly capacity for a small agri-biodiesel producer?",
    { counts: (k1) => creditAmounts(k1, "biodiesel") },
  ),
  ofK1Fact(recaptureKey("section_42j5"), () => true, RECAPTURE),
  ofK1Fact(recaptureKey("other"), () => true, RECAPTURE),
  ofK1Fact(
    healthPlanKey,
    (k1) => has(k1, "medical_insurance"),
    "Box 13 code M says that the partnership paid for your health insurance. Take the premiums for 2025, and leave out each month in which you could have joined a health plan that an employer helps to pay for: yours, your spouse's, or that of a covered child or dependent. What is left? 0 if you could all year. Was the insurance bought on the Marketplace (Form 1095-A)?",
  ),
  ofTotal(
    FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
    mayBeOnA1099,
    "Does a Form 1099-INT, 1099-DIV, 1099-B or 1099-MISC that you received report income that this foreign partnership's K-1, or another one's, also reports?",
  ),
  /* Pub. 514's general rules, which no K-1 or Schedule K-3 answers (1116/creditable.ts). */
  ofTotal(
    FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable,
    foreignTax,
    "Your return takes a credit for the foreign tax on this K-1 and on your other forms. Is a part of that tax not allowed for the credit? That is rare. It is a tax that you can get back from the other country, a tax above the rate in a treaty, or a tax on dividends or interest from something you held for 15 days or less. If you know of none, the answer is no.",
  ),
  ofK1Fact(
    (k1) => makeTaxNotCreditableKey(k1.entity.key),
    (k1) => foreignTax(k1).length > 0,
    "How much of the foreign tax on this K-1 is not allowed for the credit? 0 if all of it is allowed.",
    { counts: foreignTax },
  ),
  /* Schedule E lines A and B are about its Part I, where a K-1's royalties are (irs-1040se-inst-2025::sec::line-a::b01). */
  ofReturn(
    RENTAL_KEYS.paymentsRequire1099,
    (k1) => has(k1, "royalties"),
    "Schedule E asks this of everybody with royalties. In 2025, did you yourself pay someone $600 or more for a service or for rent, so that you had to send them a Form 1099? If you have no rental property or business of your own, the answer is no.",
  ),
  ofReturn(
    RENTAL_KEYS.filedRequired1099s,
    (k1) => has(k1, "royalties"),
    "Did you send all of the Forms 1099 that you had to send for 2025, or will you?",
  ),
  ofReturn(
    SECTION_1231_KEYS.nonrecapturedLosses,
    (k1) => has(k1, "net_section_1231_gain", "involuntary_conversion_gain"),
    "This K-1 has a gain on business property. In 2020 to 2024, did any of your returns have a loss on line 7 of Form 4797? How much of those losses have later gains on that line not used up yet? 0 if you had no such loss, or never had a Form 4797.",
  ),
  ofTotal(
    NET_INVESTMENT_INCOME_KEYS.trustMagiAdjustment,
    (k1) => (isTrust(k1) ? itemsOfType("net_investment_income")(k1) : []),
    "Box 14 code H of a trust's or an estate's K-1 is negative. Does its statement also say that your modified adjusted gross income changes, and by how much, over all such K-1s? Give a decrease as a negative amount; 0 if it says nothing.",
  ),
  ofTotal(
    NET_INVESTMENT_INCOME_KEYS.additionalModifications,
    itemsOfType(
      "estate_tax_deduction",
      "section_67e_termination_deduction",
      "listed_itemized_deduction",
    ),
    "Your deductions have an amount from a K-1: the estate tax deduction in box 10 or the excess deductions in box 11 code A of a trust's or an estate's K-1, or an expense that a fund's statement lists, such as bond premium. Over all of your K-1s, how much of these amounts is for investment income, such as interest or dividends? The statements or the trustee say. Leave out what box 14 code H of a trust's K-1 already counts; 0 if none.",
  ),
  ofTotal(
    NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment,
    saleOfOwnBusiness,
    aboutSalesOfBusinesses,
  ),
  ofReturn(
    NET_INVESTMENT_INCOME_KEYS.excludedLossCarriedIn,
    () => true,
    "You have a capital loss carried over from 2024. Did a part of it come from selling a business you worked in, or that business's property, so that your 2024 Form 8960 left it out of investment income? Its worksheet for lines 5a to 5d shows the part on line 2(i). How much was it, as a positive amount? 0 if you had no such loss or no Form 8960.",
  ),
  ofK1Fact(
    (k1) => makeK1RentalTradeOrBusinessKey(entityIdOf(k1)),
    () => true,
    "Does this K-1's entity run its rentals as a business, with regular work and to make a profit, and not as an investment? A section 199A statement that lists the rental is a sign of a yes. The entity can tell you.",
  ),
  ofTotal(
    SECTION_1256_CARRYBACK_KEY,
    itemsOfType("section_1256_gain"),
    "Your section 1256 contracts, such as futures and index options, ended 2025 with a loss, over this K-1 and everything else. You may carry the loss back to 2022, 2023 and 2024, but only against gains from such contracts in those years. If you had no such gains, the answer is no. I can't figure how much may go back, so with a yes a CPA must finish this return. Do you want to carry the loss back, and how much of it?",
  ),
  ofTotal(
    CA_PAYMENT_KEYS.k1EstimatedTax,
    paidByEntity,
    "Did a trust, an estate or an S corporation pay California estimated tax for you for 2025? The California Schedule K-1 shows it. How much in total, over all of them? 0 if none did.",
  ),
  ...nonresidentRules,
  ...CALIFORNIA_CREDIT_RULES,
  ofTotal(
    BUSINESS_INTEREST_LIMIT_KEY,
    interestLimitAmounts,
    "This K-1 has business interest that Form 8990 limits, and a small business is free of that limit. For your own businesses together, with your share of the sales that each partnership and S corporation reports to you: what were the average yearly sales for 2022 to 2024? Is one of these businesses a tax shelter? And did last year's Form 8990 carry interest of a partnership to 2025 (Schedule A, line 43, column (i)): which partnership, and how much?",
    { part: "averageAnnualGrossReceipts", open: (k1) => !receiptsKnown(limitAnswers(k1)) },
  ),
  ofK1Fact(
    () => BUSINESS_INTEREST_LIMIT_KEY,
    ({ entity }) =>
      (entity.excessBusinessInterestCarryforward ?? 0) > 0 &&
      entity.excessBusinessInterestPartnershipExempt === undefined,
    "Last year's Form 8990 carried business interest of this partnership to 2025, and this K-1 shows none. Is the partnership itself free of the limit on business interest in 2025, for example as a small business? The partnership can tell you.",
  ),
  ofTotal(
    BUSINESS_INTEREST_LIMIT_KEY,
    (k1) => (isTrust(k1) ? [] : [holdingKeyOf(k1)]),
    "Does the limit on business interest (section 163(j)) apply to every partnership and S corporation on your return itself? Its K-1 statement says so, or you can ask it. A small business is free of the limit.",
    {
      part: "passThroughsSubjectToLimit",
      open: (k1) =>
        receiptsKnown(limitAnswers(k1)) &&
        limitAnswers(k1).passThroughsSubjectToLimit === undefined,
    },
  ),
];
