import { roundToPlaces } from "../../../../src/money.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import type { Year } from "../familyDocuments.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const HOUSTON = { city: "Houston", state: "TX" };
const MIZZENFOLD = ownIssuer(18, 1, {
  ...HOUSTON,
  id: "mizzenfold",
  name: "Mizzenfold Structural Engineers Inc.",
  street: "3900 Gantry Willow Street, Suite 1120",
  zip: "77027",
  phone: "713-555-0171",
});
const NANNY = ownIssuer(18, 2, {
  ...HOUSTON,
  id: "nanny",
  name: "Hattie Brindlemoor",
  isPerson: true,
  street: "815 Cricket Ferry Lane, Unit 3",
  zip: "77022",
  phone: "713-555-0172",
});
const AFTER_SCHOOL = ownIssuer(18, 3, {
  ...HOUSTON,
  id: "paper-kite",
  name: "Paper Kite After-School House Inc.",
  street: "1140 Chalk Heron Street",
  zip: "77018",
  phone: "713-555-0173",
});

const INTERNATIONAL = "Tidewrack International Shares Fund";
const SMALL_COMPANY = "Tidewrack Small Company Fund";
/*
 * What the after-school house and its summer weeks cost for each child in 2025. Corwin's plan
 * paid $2,500 of each (box 10): Form 2441 line 2 has only what is left.
 */
const PAID_BY_PLAN = 2500;
const CARE = { "linnea-ashgrove": 4310, "tobias-ashgrove": 3940 };

/* Signe: salary, a bonus each March, and group life insurance over $50,000 (code C). */
function signePay(year: Year, lifeInsurance: number, given: Parameters<typeof pay>[1]) {
  const boxes = pay(year, { ...given, gross: roundToPlaces(given.gross + lifeInsurance, 2) });
  return { ...boxes, box12: [{ code: "C", amount: lifeInsurance }, ...(boxes.box12 ?? [])] };
}
/* Corwin: a hospital, so his plan is a 403(b) (code E). He sets $5,000 aside for child care (box 10). */
function corwinPay(year: Year, gross: number, dental: number, deferred: number) {
  const boxes = pay(year, { gross, pretax: 5000 + dental, deferred });
  return { ...boxes, box10: 5000, box12: [{ code: "E", amount: deferred }] };
}

export const ashgrove = defineFamily(
  {
    name: "ashgrove",
    number: 18,
    story:
      "A structural engineer from Norway and a hospital pharmacist in Houston, with two children and $380,000 of income. She sold her flat in Bergen before she moved to Texas, and the money is still in a bank there, over $100,000 of it. A nanny looked after the children until August 2024, when the younger one started kindergarten: her taxes were on the 2024 return, and nobody has said that she is gone.",
    taxpayer: {
      first: "Signe",
      last: "Ashgrove",
      dob: "01/24/1984",
      occupation: "Structural engineer",
    },
    spouse: { first: "Corwin", last: "Ashgrove", dob: "08/06/1982", occupation: "Pharmacist" },
    dependents: [
      { first: "Linnea", last: "Ashgrove", dob: "03/17/2016", relationship: "Daughter" },
      { first: "Tobias", last: "Ashgrove", dob: "06/11/2019", relationship: "Son" },
    ],
    phone: "713-555-0168",
    address: { ...HOUSTON, street: "2231 Wherry Lantern Street", zip: "77018" },
    filingStatus: "married_filing_jointly",
    /* The house was his grandmother's. It has no mortgage, so they take the standard deduction. */
    sources: [
      /*
       * Tax by her Form W-4: two jobs, $4,000 for the children, and $200 more from
       * each of the 24 paydays, which was meant for the nanny's taxes. She has
       * never taken it off again. 22% on the bonus.
       */
      source(
        "w-2",
        MIZZENFOLD,
        {
          lastYear: {
            ...signePay("lastYear", 214.2, {
              gross: 223_500,
              pretax: 7410,
              deferred: 23_000,
              healthPlanCost: 24_310.08,
            }),
            box2: 36_310.16,
          },
          thisYear: {
            ...signePay("thisYear", 222.6, {
              gross: 244_000,
              pretax: 7722,
              deferred: 23_500,
              healthPlanCost: 25_870.32,
            }),
            box2: 40_593.68,
          },
        },
        { layout: "four-up", quality: "fax" },
      ),
      /* $148,900 and $153,600 a year, and more for the nights. 7% to the 403(b). */
      source(
        "w-2",
        "thornwick",
        {
          lastYear: { ...corwinPay("lastYear", 152_806.48, 300, 10_696.45), box2: 22_372.91 },
          thisYear: { ...corwinPay("thisYear", 157_918.72, 312, 11_054.31), box2: 23_219.58 },
        },
        { to: "spouse" },
      ),
      source(
        "consolidated",
        "stonequay",
        {
          lastYear: {
            dividends: { box1a: 8806.13, box1b: 6734.9, box2a: 2218.47, box7: 391.52 },
            dividendForeignCountry: "Various",
            interest: { box1: 128.36 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "intl-may-2024",
                  description: INTERNATIONAL,
                  quantity: 640.118,
                  dateAcquired: "11/09/2016",
                  dateSold: "05/22/2024",
                  proceeds: 21_480.55,
                  costBasis: 15_266.75,
                },
              },
            ],
          },
          /* A new fund, bought in February and given up in April. The other sale paid for a roof. */
          thisYear: {
            dividends: { box1a: 9412.66, box1b: 7208.31, box2a: 2904.15, box7: 418.27 },
            dividendForeignCountry: "Various",
            interest: { box1: 143.92 },
            sales: [
              {
                box: "partI.boxA",
                trade: {
                  tradeId: "small-apr-2025",
                  description: SMALL_COMPANY,
                  quantity: 211.864,
                  dateAcquired: "02/14/2025",
                  dateSold: "04/09/2025",
                  proceeds: 6795.3,
                  costBasis: 8000,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "intl-aug-2025",
                  description: INTERNATIONAL,
                  quantity: 702.55,
                  dateAcquired: "11/09/2016",
                  dateSold: "08/06/2025",
                  proceeds: 26_584.49,
                  costBasis: 16_755.12,
                },
              },
            ],
          },
        },
        { layout: "columns", to: "joint" },
      ),
      /*
       * Interest once a year, on December 31. Norway takes no tax from it, so none
       * is printed. They draw on it for the summer weeks in Bergen. 40,233.18 kroner
       * at 11.3683 to the dollar on the last day of 2024 is $3,539.07.
       */
      source(
        "foreign-account",
        "fjellvik",
        {
          both: { currency: "NOK" },
          lastYear: {
            monthEnd: [
              ...Array.from({ length: 5 }, () => 1_329_385.22),
              ...Array.from({ length: 6 }, () => 1_304_885.22),
              1_345_118.4,
            ],
            interest: [{ date: "12/31/2024", amount: 40_233.18 }],
            interestInDollars: 3539.07,
          },
          thisYear: {
            monthEnd: [
              ...Array.from({ length: 5 }, () => 1_345_118.4),
              ...Array.from({ length: 6 }, () => 1_316_618.4),
              1_355_280.55,
            ],
            interest: [{ date: "12/31/2025", amount: 38_662.15 }],
          },
        },
        { quality: "hard-photo" },
      ),
      /* 33 weeks at $880, on the books: Schedule H of 2024. */
      source(
        "care-statement",
        NANNY,
        { lastYear: { amountPaid: 29_040, householdEmployee: true, providerType: "person" } },
        { to: "joint" },
      ),
      source(
        "care-statement",
        AFTER_SCHOOL,
        {
          both: { householdEmployee: false, providerType: "organization" },
          lastYear: { amountPaid: 1960 },
          thisYear: { amountPaid: 8250 },
        },
        { to: "joint" },
      ),
    ],
    answers: [
      ...Object.entries(CARE).map(([dependentSlug, cost]): [string, string, unknown] => [
        "dependents",
        `dependent_care.qualifying_person.${dependentSlug}`,
        { dependentSlug, expensesPaid: cost - PAID_BY_PLAN },
      ]),
      ["dependents", "dependent_care.expenses_incurred", 8250],
      ["dependents", "dependent_care.prior_year_expenses_paid", 0],
      ["dependents", "dependent_care.plan_exclusion_limit", 5000],
      ["dependents", "dependent_care.benefits_grace_period_carryover", 0],
      ["dependents", "dependent_care.benefits_forfeited", 0],
      ["dependents", "dependent_care.student_or_disabled_spouse", false],
      /* From the supplement that Stonequay sends in March: what of the dividends came from abroad. */
      [
        "investment_income",
        "account.stonequay-securities-llc.dividends.foreign_income",
        { grossIncome: 4126.8, qualifiedDividends: 3011.44 },
      ],
      /* All of the interest, in dollars: 38,662.15 at 10.0816 on December 31, the day it was paid. */
      [
        "investment_income",
        "account.fjellvik-sparebank-asa.interest.foreign_income",
        { grossIncome: 3834.92, country: "Norway" },
      ],
      ["foreign", "foreign_tax_credit.some_tax_not_creditable", false],
      ["prior_year", "prior_year.foreign_tax_carryover_passive", 0],
      ["prior_year", "prior_year.foreign_loss_accounts", false],
      ["foreign", "foreign_assets.lives_abroad", false],
    ],
    lastYear: {
      form1040: {
        line1z: 330_114,
        line2b: 3667,
        line3a: 6735,
        line3b: 8806,
        line7: 8432,
        line9: 351_019,
        line11: 351_019,
        line12: 29_200,
        line15: 321_819,
        line16: 61_957,
        line19: 4000,
        line20: 2934,
        line22: 55_023,
        line23: 6303,
        line24: 61_326,
        line25d: 58_830,
        line37: 2496,
      },
      schedule2: { line9: 4485, line11: 1024, line12: 794, line21: 6303 },
      /* Line 8 also holds $2,342 on line 5b: a heat pump ($2,000, the most) and $1,140 of insulation. */
      schedule3: { line1: 392, line2: 200, line8: 2934 },
      scheduleD: { line15: 8432, line16: 8432 },
      foreignAccount: "Norway",
      hasHouseholdEmployee: true,
    },
  },
  expected,
  lastYearCheck,
);
