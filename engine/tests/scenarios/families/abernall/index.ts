import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import type { FactDraft } from "../formTypeSpec.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const kelpgate = ownIssuer(6, 1, {
  id: "kelpgate",
  name: "Kelpgate Cold Storage Inc.",
  street: "880 Anchor Thistle Road",
  city: "San Diego",
  state: "CA",
  zip: "92113",
  phone: "619-555-0162",
});
const tidewren = ownIssuer(6, 2, {
  id: "tidewren",
  name: "Tidewren After-School Club",
  street: "3131 Lantern Kelp Avenue",
  city: "San Diego",
  state: "CA",
  zip: "92117",
  phone: "858-555-0163",
});

/*
 * This filer's part of the amounts that the joint 2024 return carries to 2025.
 * All 2024 pay is community income, half of it each: the spouses separated on
 * December 29, 2024, and what one earns after that day is that one's own
 * (California Family Code 771).
 */
const SHARES: FactDraft[] = [
  /*
   * By their "individual net long-term and net short-term capital losses" of 2024
   * (26 CFR 1.1212-1(c)(1)(iv)). The joint account lost 9,412, half of it each. The
   * inherited shares that lost 4,286 were the spouse's alone (Family Code 770).
   * 10,698 x 4,706 / 13,698; the spouse has the other 7,023.
   */
  ["capital_gains", "capital_gains.long_term_loss_carryover", 3675],
  /* Divided "in any way you choose as long as you both agree" (1040 instructions, line 26): 910 / 2. */
  ["estimated_payments", "estimated_tax.prior_year_overpayment_applied", 455],
  /* The same for California (540 instructions, line 72): 1,568 / 2. */
  ["estimated_payments", "ca_payments.prior_year_overpayment_applied", 784],
  /*
   * "Your share of the tax on the joint return" (Form 2210, line 8), by the tax of
   * two separate 2024 returns with the status of 2025 (Pub. 505): head of
   * household with one child each, 4,290 and 3,822. 13,866 x 4,290 / 8,112.
   */
  ["other", "prior_year.federal_tax", 7333],
];

export const abernall = defineFamily(
  {
    name: "abernall",
    number: 6,
    story:
      "A dental hygienist in San Diego separated in December 2024 and was divorced in August 2025: a joint return last year, head of household this year. The older child stayed, and the younger lives with the other parent, who kept the house and an inherited account. The joint return carries a capital loss and two overpayments to 2025, and only a part of each belongs here.",
    taxpayer: {
      first: "Corinne",
      last: "Abernall",
      dob: "07/19/1980",
      occupation: "Dental hygienist",
    },
    spouse: {
      first: "Teodor",
      last: "Abernall",
      dob: "01/30/1979",
      occupation: "Warehouse manager",
    },
    dependents: [
      {
        first: "Maren",
        last: "Abernall",
        dob: "03/09/2009",
        relationship: "Daughter",
        /* With the other parent on vacations and every third weekend. A summer job at the pool. */
        answers: { monthsLivedWithYou: 10, daysLivedWithYou: 294, grossIncome: 1140 },
      },
      {
        first: "Silas",
        last: "Abernall",
        dob: "05/22/2011",
        relationship: "Son",
        onReturn: { thisYear: false },
      },
    ],
    phone: "858-555-0171",
    address: {
      lastYear: {
        street: "5518 Larkspur Cannery Road",
        city: "San Diego",
        state: "CA",
        zip: "92117",
        county: "San Diego",
      },
      thisYear: {
        street: "2209 Ternhollow Street",
        apt: "Apt 3C",
        city: "San Diego",
        state: "CA",
        zip: "92104",
        county: "San Diego",
      },
    },
    filingStatus: { lastYear: "married_filing_jointly", thisYear: "head_of_household" },
    sources: [
      source(
        "w-2",
        "cinderbrook",
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 104_416,
              pretax: 3848,
              deferred: 4176.64,
              healthPlanCost: 19_344,
              state: "CA",
            }),
            box2: 9047.1,
            box17: 3759.8,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 107_536,
              pretax: 3406,
              deferred: 4301.44,
              healthPlanCost: 15_210,
              state: "CA",
            }),
            box2: 9087.36,
            box17: 3714.36,
          },
        },
        { layout: "stacked", quality: "photo" },
      ),
      source(
        "w-2",
        kelpgate,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 66_586.2,
              pretax: 1464,
              deferred: 1997.59,
              state: "CA",
            }),
            box2: 5728.41,
            box17: 2130.89,
          },
        },
        { layout: "stacked", to: "spouse" },
      ),
      source("1099-int", "copperline", {
        lastYear: { box1: 412.66 },
        thisYear: { box1: 236.18 },
      }),
      source(
        "consolidated",
        "harrowick",
        {
          lastYear: {
            dividends: { box1a: 1712.9, box1b: 1455.18 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "quernstone-2024",
                  description: "260 sh Quernstone Materials",
                  quantity: 260,
                  dateAcquired: "03/16/2021",
                  dateSold: "11/18/2024",
                  proceeds: 5304.1,
                  costBasis: 14_716.35,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 1018.35, box1b: 881.2, box2a: 214.6 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "ashlar-2025",
                  description: "75 sh Ashlarfinch Utilities",
                  quantity: 75,
                  dateAcquired: "10/02/2020",
                  dateSold: "09/23/2025",
                  proceeds: 6870.3,
                  costBasis: 5012.85,
                },
              },
            ],
          },
        },
        { layout: "columns" },
      ),
      source(
        "consolidated",
        "stonequay",
        {
          lastYear: {
            dividends: { box1a: 1306.44, box1b: 1306.44 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "pellam-2024",
                  description: "150 sh Pellam Rail Holdings",
                  quantity: 150,
                  dateAcquired: "05/30/2019",
                  dateSold: "11/18/2024",
                  proceeds: 3921,
                  costBasis: 8207.15,
                },
              },
            ],
          },
        },
        { layout: "columns", to: "spouse" },
      ),
      source(
        "1098",
        "winterbourne",
        {
          lastYear: {
            box1: 18_450.08,
            box2: 345_637.06,
            box3: "06/10/2022",
            box7SameAddress: true,
          },
        },
        { to: "joint" },
      ),
      source("care-statement", tidewren, {
        lastYear: { amountPaid: 2340, householdEmployee: false },
      }),
    ],
    answers: [
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 0],
      ["filing_status", "filing_status.ca_hoh_marital_status", "divorced_or_separated"],
      ["federal_return", "federal_return.former_spouse_ssn", "400-00-9201"],
      /* A renter since December 2024, and no gifts this year. */
      [
        "ca_renters_credit",
        "ca_renters_credit.record",
        { paidRentHalfYear: true, exemptPropertyHalfYear: false, homeownersExemption: "none" },
      ],
      ["mortgage", "mortgage.interest_form_1098", 0],
      ["state_local_tax", "state_local_tax.real_estate", 0],
      ["charitable", "charitable.cash", 0],
    ],
    answersWhenAsked: SHARES,
    /* No California difference: see tillbrook. */
    decisions: { "decisions.scope.must_file_schedule_ca": false },
    lastYear: {
      form1040: {
        line1z: 159_516,
        line2b: 413,
        line3a: 2762,
        line3b: 3019,
        line7: -3000,
        line9: 159_948,
        line11: 159_948,
        line12: 30_760,
        line15: 129_188,
        line16: 18_334,
        line19: 4000,
        line20: 468,
        line22: 13_866,
        line24: 13_866,
        line25d: 14_776,
        line34: 910,
        line36: 910,
      },
      /* Form 2441: 20% of the 2,340 paid until Silas turned 13 on May 22, 2024. */
      schedule3: { line2: 468, line8: 468 },
      scheduleA: {
        line5a: 7713,
        line5b: 6118,
        line5c: 287,
        line5d: 14_118,
        line5e: 10_000,
        line8a: 18_450,
        line11: 2310,
        line14: 2310,
        line17: 30_760,
      },
      scheduleD: { line15: -13_698, line16: -13_698, line21: -3000 },
      form540: {
        line17: 159_948,
        line19: 132_783,
        line31: 5543,
        line48: 4323,
        line64: 4323,
        line71: 5891,
        line97: 1568,
        line98: 1568,
      },
    },
  },
  expected,
  lastYearCheck,
);
