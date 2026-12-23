/*
 * Answers that a K-1 makes the return wait for and that are facts of their own,
 * outside the K-1 and its holding. Some are asked once for the whole return.
 */

import {
  BUSINESS_INTEREST_LIMIT_KEY,
  CA_PAYMENT_KEYS,
  FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
  GENERAL_BUSINESS_CREDIT_KEYS,
  k1EntityIdOf,
  makeK1BiodieselCreditKey,
  makeK1LowIncomeHousingRecaptureFactKey,
  makeSelfEmployedHealthPlanFactKey,
  NET_INVESTMENT_INCOME_KEYS,
  SECTION_1231_KEYS,
  type BusinessInterestLimitFactValue,
} from "../facts/index.js";
import { has, isShareholder, isTrust, type K1Case, type QuestionRule } from "./rule.js";

/* A fact of the whole return: the first K-1 that raises it asks it. */
const ofReturn = (key: string, open: QuestionRule["open"], text: string): QuestionRule => ({
  fields: ["whole_fact"],
  factKey: () => key,
  open,
  whenStopped: true,
  text,
});

const ofK1Fact = (
  factKey: QuestionRule["factKey"],
  open: QuestionRule["open"],
  text: string,
): QuestionRule => ({ fields: ["whole_fact"], factKey, open, whenStopped: true, text });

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
    (k1) => isTrust(k1) && has(k1, "estate_tax_deduction", "section_67e_termination_deduction"),
    "Add up the estate tax deduction (box 10) and the excess deductions (box 11 code A) on the K-1s of your trusts and estates. How much of the total is for investment income, such as interest or dividends? The statement or the trustee says. Leave out what box 14 code H already counts; 0 if none.",
  ),
  ofReturn(
    CA_PAYMENT_KEYS.k1EstimatedTax,
    (k1) => isTrust(k1) || isShareholder(k1),
    "Did a trust, an estate or an S corporation pay California estimated tax for you for 2025? The California Schedule K-1 shows it. How much in total, over all of them? 0 if none did.",
  ),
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
