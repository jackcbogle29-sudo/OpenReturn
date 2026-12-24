/*
 * Answers that a K-1 makes the return wait for and that are facts of their own,
 * outside the K-1 and its holding. Some are asked once for the whole return.
 */

import {
  BUSINESS_INTEREST_LIMIT_KEY,
  BUSINESS_LOSS_LIMIT_KEYS,
  CA_PAYMENT_KEYS,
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
  scheduleK3Of,
  SECTION_1231_KEYS,
  SECTION_1256_CARRYBACK_KEY,
  type BusinessInterestLimitFactValue,
  type CaStatedAmountLine,
} from "../facts/index.js";
import { hasCapitalGain } from "../federal/passThrough/otherFormIncome.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import { SCHEDULE_E_ROUTES } from "../state/ca/k1California.js";
import {
  entityWord,
  has,
  isShareholder,
  isTrust,
  ofHolding,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

/* A fact of the whole return: the first K-1 that raises it asks it. */
const ofReturn = (
  key: string,
  open: QuestionRule["open"],
  text: string,
  more: Pick<QuestionRule, "always"> = {},
): QuestionRule => ofK1Fact(() => key, open, text, more);

const ofK1Fact = (
  factKey: QuestionRule["factKey"],
  open: QuestionRule["open"],
  text: string,
  more: Pick<QuestionRule, "always"> = {},
): QuestionRule => ({ fields: ["whole_fact"], factKey, open, whenStopped: true, text, ...more });

const isForeignPartnership = ({ entity: { k1 } }: K1Case) =>
  k1.form === "8865" || (k1.form === "1065" && k1.foreignPartnership === true);

const recaptureKey = (kind: "section_42j5" | "other") => (k1: K1Case) =>
  makeK1LowIncomeHousingRecaptureFactKey(k1EntityIdOf(k1.entity.key) ?? k1.entity.key, kind);

const healthPlanKey = (k1: K1Case) =>
  makeSelfEmployedHealthPlanFactKey(k1EntityIdOf(k1.entity.key) ?? k1.entity.key);

const RECAPTURE =
  "The K-1 takes back part of a low-income housing credit from earlier years. For the building it names: its address, its identification number (BIN) and the date it was placed in service, the credit you got from it in each earlier year, and any part of those credits that you could not use. The statement and your K-1s of those years show them.";

const hasInterestAmounts = (k1: K1Case) =>
  has(
    k1,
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
const hasForeignTax = (k1: K1Case) =>
  has(k1, "foreign_tax_paid") ||
  (scheduleK3Of(k1.entity.k1)?.foreignIncome ?? []).some(({ foreignTax = 0 }) => foreignTax > 0);

/* A business the owner works in, whose income is not net investment income. */
const worksInBusiness = ({ holding }: K1Case) =>
  holding.materiallyParticipated === true && holding.tradesFinancialInstruments !== true;

/* A capital gain of such a business, a part of which Form 8960 may take out. */
const mayFreeGainOfNiit = (k1: K1Case) =>
  k1.files("form-8960") && !isTrust(k1) && worksInBusiness(k1) && hasCapitalGain(k1.entity);

/* A sale of a business the owner works in, for Form 8960 line 5c (8960/statedAnswers.ts). */
const soldOwnBusiness = (k1: K1Case) =>
  worksInBusiness(k1) &&
  (k1.holding.disposedOfEntirely === true || k1.holding.partialDisposal !== undefined);

/* A business, a rental or a royalty of the K-1: what California's elective tax and withholding are on. */
const BUSINESS_ROUTES = [...SCHEDULE_E_ROUTES, "form_4797_line_2"] as const;
const hasBusinessIncome = ({ entity }: K1Case) =>
  BUSINESS_ROUTES.some((route) => itemsWithRoute(entity, route).length > 0);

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
  ofReturn(
    caCaliforniaAmountKey(line),
    ({ entity }) => routes.some((route) => itemsWithRoute(entity, route).length > 0),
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
const CALIFORNIA_CREDIT_RULES: ReadonlyArray<QuestionRule> = [
  ofK1Fact(
    (k1) => makeCaPteElectiveCreditFactKey(k1EntityIdOf(k1.entity.key) ?? k1.entity.key),
    (k1) =>
      k1.california &&
      hasBusinessIncome(k1) &&
      k1.valueOf(makeCaPteElectiveCreditFactKey(k1EntityIdOf(k1.entity.key) ?? k1.entity.key)) ===
        undefined,
    "Two things on the California Schedule K-1 or its statement can lower your California tax. Does it show a pass-through entity elective tax credit, and how much? 0 if none. And does it show income tax that was paid to another state for you: which state, how much tax, and on how much income?",
    { always: true },
  ),
  ofReturn(
    CA_RETURN_AMOUNT_KEYS.withholding592B,
    (k1) =>
      k1.california &&
      hasBusinessIncome(k1) &&
      k1.valueOf(CA_RETURN_AMOUNT_KEYS.withholding592B) === undefined,
    "Did you get a Form 592-B for 2025? It shows California tax that was withheld for you, by a partnership for example. How much in total, over all of them? 0 if you got none.",
    { always: true },
  ),
];

export const RETURN_RULES: ReadonlyArray<QuestionRule> = [
  ofK1Fact(
    (k1) => GENERAL_BUSINESS_CREDIT_KEYS.k1Research(k1.entity.key),
    () => true,
    "This K-1 has a research credit. Did you and the business each have average yearly sales of $50 million or less in the three years before 2025? And how much of your taxable income for 2025 comes from this business?",
  ),
  ofK1Fact(
    (k1) => makeK1BiodieselCreditKey(k1.entity.key),
    () => true,
    "This K-1 has a biodiesel credit. Does the attached statement say that a part of it is for sustainable aviation fuel, and how much (0 if none)? Does it give a number of gallons and a yearly capacity for a small agri-biodiesel producer?",
  ),
  ofK1Fact(recaptureKey("section_42j5"), () => true, RECAPTURE),
  ofK1Fact(recaptureKey("other"), () => true, RECAPTURE),
  ofK1Fact(
    healthPlanKey,
    (k1) => has(k1, "medical_insurance"),
    "Box 13 code M says that the partnership paid for your health insurance. Take the premiums for 2025, and leave out each month in which you could have joined a health plan that an employer helps to pay for: yours, your spouse's, or that of a covered child or dependent. What is left? 0 if you could all year. Was the insurance bought on the Marketplace (Form 1095-A)?",
  ),
  ofReturn(
    FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
    isForeignPartnership,
    "Does a Form 1099-INT, 1099-DIV, 1099-B or 1099-MISC that you received report income that this foreign partnership's K-1 also reports?",
  ),
  /* Pub. 514's general rules, which no K-1 or Schedule K-3 answers (1116/creditable.ts). */
  ofReturn(
    FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable,
    hasForeignTax,
    "Your return takes a credit for the foreign tax on this K-1 and on your other forms. Is a part of that tax not allowed for the credit? That is rare. It is a tax that you can get back from the other country, a tax above the rate in a treaty, or a tax on dividends or interest from something you held for 15 days or less. If you know of none, the answer is no.",
  ),
  ofK1Fact(
    (k1) => makeTaxNotCreditableKey(k1.entity.key),
    hasForeignTax,
    "How much of the foreign tax on this K-1 is not allowed for the credit? 0 if all of it is allowed.",
  ),
  ofReturn(
    SECTION_1231_KEYS.nonrecapturedLosses,
    (k1) => has(k1, "net_section_1231_gain", "involuntary_conversion_gain"),
    "This K-1 has a gain on business property. In 2020 to 2024, did any of your returns have a loss on line 7 of Form 4797? How much of those losses have later gains on that line not used up yet? 0 if you had no such loss, or never had a Form 4797.",
  ),
  ofReturn(
    NET_INVESTMENT_INCOME_KEYS.trustMagiAdjustment,
    (k1) => isTrust(k1) && has(k1, "net_investment_income"),
    "Box 14 code H of the K-1 is negative. Does the statement also say that your modified adjusted gross income changes, and by how much? Give a decrease as a negative amount; 0 if it says nothing.",
  ),
  ofReturn(
    NET_INVESTMENT_INCOME_KEYS.additionalModifications,
    (k1) =>
      has(
        k1,
        "estate_tax_deduction",
        "section_67e_termination_deduction",
        "listed_itemized_deduction",
      ),
    "Your deductions have an amount from a K-1: the estate tax deduction in box 10 or the excess deductions in box 11 code A of a trust's or an estate's K-1, or an expense that a fund's statement lists, such as bond premium. Over all of your K-1s, how much of these amounts is for investment income, such as interest or dividends? The statements or the trustee say. Leave out what box 14 code H of a trust's K-1 already counts; 0 if none.",
  ),
  ofReturn(
    NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment,
    soldOwnBusiness,
    "You worked in this business and sold your interest, and most of such a gain is free of the 3.8% tax on investment income. Suppose that the business had sold everything it owns at market value just before your sale. How much of your gain or loss would come from its operating business, and how much from other things, such as stocks, bonds or property it rents out? The business or its accountant can tell you.",
  ),
  ofReturn(
    NET_INVESTMENT_INCOME_KEYS.excludedLossCarriedIn,
    () => true,
    "You have a capital loss carried over from 2024. Did a part of it come from selling a business you worked in, or that business's property, so that your 2024 Form 8960 left it out of investment income? Its worksheet for lines 5a to 5d shows the part on line 2(i). How much was it, as a positive amount? 0 if you had no such loss or no Form 8960.",
  ),
  ofK1Fact(
    (k1) => makeK1RentalTradeOrBusinessKey(k1EntityIdOf(k1.entity.key) ?? k1.entity.key),
    () => true,
    "Does this K-1's entity run its rentals as a business, with regular work and to make a profit, and not as an investment? A section 199A statement that lists the rental is a sign of a yes. The entity can tell you.",
  ),
  /* Form 8960 counts the whole gain while nobody has said (8960/k1OtherFormIncome.ts). */
  ofHolding(
    ["businessCapitalGain"],
    (k1) => mayFreeGainOfNiit(k1) && k1.holding.businessCapitalGain === undefined,
    (k1) =>
      `This K-1 has a capital gain or loss, and you work in this business. A gain on something that the business itself owned or used, such as goodwill, is free of the 3.8% tax on investment income. How much of the gain is that, and not from investments such as stocks? The statement with the K-1 or ${entityWord(k1)} can tell you. Give a loss as a negative amount; 0 if none.`,
    { always: true },
  ),
  /* No fund that trades and no business property has a gain (461/businessGain.ts), so 0 and no answer are the same. The question above asks it of an owner who works there. */
  ofReturn(
    BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain,
    (k1) =>
      k1.files("form-461") &&
      k1.businessCapitalGain === 0 &&
      !mayFreeGainOfNiit(k1) &&
      has(k1, "net_short_term_capital_gain", "net_long_term_capital_gain") &&
      k1.valueOf(BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain) === undefined,
    "Your business losses are above the yearly limit, and a gain that comes from a business makes room for more of them. Did any of your capital gains or losses of 2025 come from something that a business owned or used, such as goodwill, and not from investments? How much in total, a loss as a negative amount? 0 if none.",
    { always: true },
  ),
  ofReturn(
    SECTION_1256_CARRYBACK_KEY,
    (k1) => has(k1, "section_1256_gain"),
    "Your section 1256 contracts, such as futures and index options, ended 2025 with a loss, over this K-1 and everything else. You may carry the loss back to 2022, 2023 and 2024, but only against gains from such contracts in those years. If you had no such gains, the answer is no. I can't figure how much may go back, so with a yes a CPA must finish this return. Do you want to carry the loss back, and how much of it?",
  ),
  ofReturn(
    CA_PAYMENT_KEYS.k1EstimatedTax,
    (k1) => isTrust(k1) || isShareholder(k1),
    "Did a trust, an estate or an S corporation pay California estimated tax for you for 2025? The California Schedule K-1 shows it. How much in total, over all of them? 0 if none did.",
  ),
  ...nonresidentRules,
  ...CALIFORNIA_CREDIT_RULES,
  ofReturn(
    BUSINESS_INTEREST_LIMIT_KEY,
    (k1) => hasInterestAmounts(k1) && !receiptsKnown(limitAnswers(k1)),
    "This K-1 has business interest that Form 8990 limits, and a small business is free of that limit. For your own businesses together, with your share of the sales that each partnership and S corporation reports to you: what were the average yearly sales for 2022 to 2024? Is one of these businesses a tax shelter? And did last year's Form 8990 carry interest of a partnership to 2025 (Schedule A, line 43, column (i)): which partnership, and how much?",
  ),
  ofK1Fact(
    () => BUSINESS_INTEREST_LIMIT_KEY,
    ({ entity }) =>
      (entity.excessBusinessInterestCarryforward ?? 0) > 0 &&
      entity.excessBusinessInterestPartnershipExempt === undefined,
    "Last year's Form 8990 carried business interest of this partnership to 2025, and this K-1 shows none. Is the partnership itself free of the limit on business interest in 2025, for example as a small business? The partnership can tell you.",
  ),
  ofReturn(
    BUSINESS_INTEREST_LIMIT_KEY,
    (k1) =>
      !isTrust(k1) &&
      receiptsKnown(limitAnswers(k1)) &&
      limitAnswers(k1).passThroughsSubjectToLimit === undefined,
    "Does the limit on business interest (section 163(j)) apply to every partnership and S corporation on your return itself? Its K-1 statement says so, or you can ask it. A small business is free of the limit.",
  ),
];
