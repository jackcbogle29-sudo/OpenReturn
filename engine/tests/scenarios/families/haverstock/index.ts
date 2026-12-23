import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const sandwick = ownIssuer(15, 1, {
  id: "sandwick-tern",
  name: "Sandwick Tern Bank",
  street: "1177 Causeway Reed Avenue",
  city: "St. Petersburg",
  state: "FL",
  zip: "33702",
  phone: "727-555-0171",
});

/* Her part of last year's Form 8606: the contributions of 2023 (6,500) and 2024 (7,000), none deducted. */
const BASIS = 13_500;
const ira = {
  /* For 2025, paid on March 3, 2026. A plan at work and a separate return leave no deduction. */
  nondeductibleContributions: 7000,
  contributionsMadeIn2026: 7000,
  convertedToRoth: 25_000,
  /* 13,500 of 42,187 is 0.320, with three decimals or with more: Form 8606 line 10 allows both. */
  yearEndValue: 17_187.46,
};

export const haverstock = defineFamily(
  {
    name: "haverstock",
    number: 15,
    story:
      "A logistics director in Tampa files apart from her husband, a veterinarian whose student loan payment follows his own income. He itemizes the mortgage, so she must itemize too, with less than the standard deduction. In May 2025 she converted a part of her IRA to a Roth IRA and told the app that none of the money had been taxed before, but last year's Form 8606 says otherwise.",
    taxpayer: {
      first: "Philippa",
      last: "Haverstock",
      dob: "10/21/1982",
      occupation: "Logistics director",
    },
    spouse: {
      first: "Desmond",
      last: "Haverstock",
      dob: "04/08/1985",
      occupation: "Veterinarian",
    },
    phone: "813-555-0172",
    address: {
      street: "2714 W Sandbur Crossing",
      city: "Tampa",
      state: "FL",
      zip: "33611",
      county: "Hillsborough",
    },
    filingStatus: "married_filing_separately",
    sources: [
      /*
       * 26 pay periods of $7,115.38 and a bonus of $21,500 in March 2024; then $7,384.62 and
       * $24,000. After a bill in April she had $250 more withheld each payday.
       */
      source(
        "w-2",
        "halvergate",
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 206_499.88,
              pretax: 2444,
              deferred: 23_000,
              healthPlanCost: 8736,
            }),
            box2: 32_561.62,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 216_000.12,
              pretax: 2506.4,
              deferred: 23_500,
              healthPlanCost: 9204,
            }),
            box2: 40_866.28,
          },
        },
        { layout: "four-up", printedAs: { lastYear: "HALVERGATE LOGISTICS" } },
      ),
      source(
        "1099-r",
        "ashlarton",
        {
          thisYear: {
            box1: 25_000,
            box2a: 25_000,
            box2b: { taxableAmountNotDetermined: true },
            box7: "2",
            box7IraSepSimple: true,
          },
        },
        { layout: "custodian" },
      ),
      source(
        "1099-int",
        sandwick,
        { lastYear: { box1: 1688.41 }, thisYear: { box1: 1264.07 } },
        { quality: "fuzzy" },
      ),
    ],
    answers: [
      ["retirement", "retirement.traditional_ira.taxpayer", { ...ira, basisPriorYears: 0 }],
      ["filing_status", "filing_status.spouse_itemizes", true],
      ["filing_status", "filing_status.lived_apart_from_spouse_last_6_months", false],
      ["filing_status", "filing_status.legally_separated_apart_at_year_end", false],
      /* The joint account is under Desmond's number. She reports her half. */
      [
        "investment_income",
        "account.gulf-reach-joint.interest",
        { payerName: "Alderstone National Bank", box1: 93.62 },
      ],
      /* She pays the property tax of the house from her own account, and he the mortgage. */
      ["state_local_tax", "state_local_tax.real_estate", 6102.44],
      /*
       * Florida has no income tax, so she takes its sales tax from the table: $1,179 for an income of
       * $200,000 to $225,000 and one person. The county's part is prorated by days: Hillsborough
       * stopped two of its three 0.5% taxes from January to May 2025 (Florida TIP 24A01-15 and
       * 25A01-02), so 151 days at 0.5% and 214 at 1.5% make 1.086%, or 0.181 of the state's 6%: $213.
       */
      ["state_local_tax", "state_local_tax.general_sales_tax", 1392],
      ["mortgage", "mortgage.interest_form_1098", 0],
      ["state_local_tax", "state_local_tax.personal_property", 0],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["charitable", "charitable.cash", 1350],
      ["charitable", "charitable.noncash", 0],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      /* New glasses and a dental crown: far below 7.5% of the income. */
      ["medical", "medical.expenses_total", 1612.4],
    ],
    answersWhenAsked: [
      ["retirement", "retirement.traditional_ira.taxpayer", { ...ira, basisPriorYears: BASIS }],
    ],
    decisions: {
      "decisions.itemize_vs_standard": "itemized",
      "decisions.itemized.elect_general_sales_tax": true,
      "decisions.scope.must_file_8606": true,
    },
    lastYear: {
      noDocument: {
        line2b: {
          amount: 118.35,
          why: "Her half of the joint account: the form has Desmond's number.",
          payer: "Alderstone National Bank",
        },
      },
      copiesInPacket: true,
      form1040: {
        line1z: 181_056,
        line2b: 1806,
        line9: 182_862,
        line11: 182_862,
        line12: 6425,
        line15: 176_437,
        line16: 35_387,
        line22: 35_387,
        line23: 781,
        line24: 36_168,
        line25d: 32_598,
        line37: 3570,
      },
      schedule2: { line11: 712, line12: 69, line21: 781 },
      /* A separate return stops at $5,000 of state and local tax. The property tax alone is over it. */
      scheduleA: {
        line5b: 5871,
        line5d: 5871,
        line5e: 5000,
        line11: 1425,
        line14: 1425,
        line17: 6425,
      },
      other: [
        [
          "prior_year_return",
          "prior_year_return.form_8606.taxpayer",
          { returnYear: 2024, owner: "taxpayer", line14: BASIS },
        ],
      ],
    },
  },
  expected,
  lastYearCheck,
);
