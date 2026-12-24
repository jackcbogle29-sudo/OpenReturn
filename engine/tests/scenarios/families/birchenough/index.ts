import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const LUNCH_COUNTER = ownIssuer(13, 1, {
  id: "basil-heron",
  name: "Basil Heron Lunch Counter LLC",
  street: "918 Tamarisk Spoon Avenue",
  city: "Fresno",
  state: "CA",
  zip: "93721",
  phone: "559-555-0188",
});

/* A silver plan for the mother alone. Wren is on Medi-Cal, so she is on no policy. */
const policy = (
  year: 2024 | 2025,
  month: { enrollmentPremium: number; slcspPremium: number; advancePayment: number },
) => {
  const [policyStartDate, policyEndDate] = [`01/01/${year}`, `12/31/${year}`];
  const ofTheYear = (amount: number) => Math.round(amount * 1200) / 100;
  return {
    marketplaceId: "CA-90-0001",
    policyNumber: `MF-${year}-20871`,
    policyStartDate,
    policyEndDate,
    coveredIndividuals: [
      { name: "Odette Birchenough", startDate: policyStartDate, endDate: policyEndDate },
    ],
    months: Array.from({ length: 12 }, () => ({ ...month })),
    annualTotals: {
      enrollmentPremium: ofTheYear(month.enrollmentPremium),
      slcspPremium: ofTheYear(month.slcspPremium),
      advancePayment: ofTheYear(month.advancePayment),
    },
  };
};

export const birchenough = defineFamily(
  {
    name: "birchenough",
    number: 13,
    story:
      "A single mother in Fresno who stocks shelves on weekday mornings and works the grill of a lunch counter on weekends. Her daughter of 4 goes to preschool, and a Covered California plan costs her almost nothing. The year before, a shop that closed left her on unemployment benefits for six weeks. She wants to file early, for the refund that pays for the winter, but the lunch counter, whose owner does the payroll at the kitchen table, has not sent its W-2.",
    taxpayer: {
      first: "Odette",
      last: "Birchenough",
      dob: "03/22/1996",
      occupation: "Stock clerk",
    },
    dependents: [
      {
        first: "Wren",
        last: "Birchenough",
        dob: "05/19/2021",
        relationship: "Daughter",
        answers: { daysLivedWithYou: 365, grossIncome: 0 },
      },
    ],
    phone: "559-555-0187",
    address: {
      street: "2264 Quince Ladder Street",
      apt: "Unit B",
      city: "Fresno",
      state: "CA",
      zip: "93702",
      county: "Fresno",
    },
    filingStatus: "head_of_household",
    sources: [
      /*
       * From February 26, 2024: 22 paydays of 46 hours at $16.60, then 26 of 47 hours at $17.25.
       * Her Form W-4 still says single, from the time before Wren.
       */
      source(
        "w-2",
        "marrowfield",
        {
          lastYear: {
            ...pay("lastYear", { gross: 16_799.2, state: "CA" }),
            box2: 444.62,
            box17: 38.72,
          },
          thisYear: {
            ...pay("thisYear", { gross: 21_079.5, state: "CA" }),
            box2: 607.88,
            box17: 59.54,
          },
        },
        { quality: "photo" },
      ),
      /*
       * The minimum wage: 650 hours at $16.00 from March 2, 2024, about 15 a weekend, then 49
       * weekends of 13 hours at $16.50. Too little for any income tax to be taken.
       */
      source(
        "w-2",
        LUNCH_COUNTER,
        {
          lastYear: { ...pay("lastYear", { gross: 10_400, state: "CA" }), box2: 0 },
          thisYear: { ...pay("thisYear", { gross: 10_510.5, state: "CA" }), box2: 0 },
        },
        { late: true },
      ),
      /*
       * Six weeks of $298 in January and February 2024, before both jobs, with 10% withheld as she
       * asked. Her pay at the shop was about $600 a week.
       */
      source("1099-g", "state-benefits", {
        lastYear: { box1: 1788, box4: 178.8, box10a: "CA" },
      }),
      source("1099-int", "tallowfield", { lastYear: { box1: 11.62 }, thisYear: { box1: 10.18 } }),
      /*
       * In 2024 the marketplace expected an income of $31,500, 159% of the poverty line: 0.36% of
       * it, $9.45 a month, was hers to pay. In October 2024 it renewed the plan on an income of
       * $29,000, 142% of the line of that year, and paid the whole price of the second lowest
       * silver plan in 2025. She never told it of the raise.
       */
      source(
        "1095-a",
        "meadowfern",
        {
          lastYear: policy(2024, {
            enrollmentPremium: 398.62,
            slcspPremium: 391.44,
            advancePayment: 381.99,
          }),
          thisYear: policy(2025, {
            enrollmentPremium: 421.17,
            slcspPremium: 412.85,
            advancePayment: 412.85,
          }),
        },
        { quality: "hard-photo" },
      ),
      /* Her share of the fee: 44 weeks at $65, then 50 weeks at $85. */
      source(
        "care-statement",
        "pebblewick",
        {
          both: { householdEmployee: false, providerType: "organization" },
          lastYear: { amountPaid: 2860 },
          thisYear: { amountPaid: 4250 },
        },
        { quality: "photo" },
      ),
    ],
    answers: [
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["health_coverage", "health_coverage.ptc.allocates_policy_or_marriage_calc", false],
      ["health_coverage", "health_coverage.ptc.dependents_modified_agi", 0],
      ["use_tax", "use_tax.owed_amount", 0],
      ["filing_status", "filing_status.ca_hoh_marital_status", "not_married"],
      [
        "dependents",
        "dependent_care.qualifying_person.wren-birchenough",
        { dependentSlug: "wren-birchenough", expensesPaid: 4250 },
      ],
      ["dependents", "dependent_care.prior_year_expenses_paid", 0],
      ["dependents", "dependent_care.ca_household_funds", []],
      [
        "ca_renters_credit",
        "ca_renters_credit.record",
        { paidRentHalfYear: true, exemptPropertyHalfYear: false, homeownersExemption: "none" },
      ],
      ["eic", "eic.nonresident_alien", false],
      ["eic", "eic.qualifying_child_of_another", false],
      ["eic", "eic.barred_by_irs", false],
      ["eic", "eic.denied_in_earlier_year", false],
      ["ca_eitc", "ca_eitc.ftb_disallowed_earlier_year", false],
    ],
    /*
     * "If there are no differences between your federal and California income or
     * deductions, do not file Schedule CA (540)" (2025 Form 540 booklet, line 14).
     */
    decisions: { "decisions.scope.must_file_schedule_ca": false },
    lastYear: {
      copiesInPacket: true,
      form1040: {
        line1z: 27_199,
        line2b: 12,
        line8: 1788,
        line9: 28_999,
        line11: 28_999,
        line12: 21_900,
        line15: 7099,
        line16: 708,
        line20: 708,
        line25d: 624,
        line27: 3213,
        line28: 1700,
        line31: 113,
        line34: 5650,
      },
      schedule1: { line7: 1788, line10: 1788 },
      /*
       * Form 2441: 28% of $2,860 is $801, more than the tax. Form 8962: the income was 147% of
       * the poverty line, so nothing was hers to pay: 12 x 391.44 less 12 x 381.99.
       */
      schedule3: { line2: 708, line8: 708, line9: 113, line15: 113 },
      /*
       * California does not tax the benefits. Form FTB 3514, by the 2024 booklet: its table gives
       * $89 at the federal income of $28,999 ($143 at her pay), and the smaller one counts. The
       * young child credit is 1,154 less 21.67 for each $100 of pay over $26,626:
       * 5.73 x 21.67 = 124.16, so 1,029.84.
       */
      form540: {
        line17: 27_211,
        line19: 16_131,
        line31: 161,
        line71: 39,
        line75: 89,
        line76: 1030,
        line97: 1158,
      },
    },
  },
  expected,
  lastYearCheck,
);
