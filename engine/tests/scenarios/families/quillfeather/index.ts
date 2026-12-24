import {
  AMT_KEYS,
  CA_PAYMENT_KEYS,
  CA_PRIOR_YEAR_AMT_KEYS,
  makeNoncashGiftFactKey,
  MORTGAGE_KEYS,
  PRIOR_YEAR_MINIMUM_TAX_KEYS,
} from "../../../../src/facts/index.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const quorrinvale = ownIssuer(20, 1, {
  id: "quorrinvale",
  name: "Quorrinvale Biologics Inc.",
  street: "385 Cormorant Gantry Drive",
  city: "South San Francisco",
  state: "CA",
  zip: "94080",
  phone: "650-555-0171",
});

/* Her grandparents' trust: her aunt is the trustee, and a new accountant writes its date after the name. */
const familyTrust = ownIssuer(20, 2, {
  id: "family-trust",
  name: "Quillfeather Family Trust",
  spellings: ["QUILLFEATHER FAMILY TRUST DTD 03/11/2009"],
  street: "51 Lark Cistern Road",
  city: "Petaluma",
  state: "CA",
  zip: "94952",
  phone: "707-555-0172",
  fiduciary: "Perpetua Quillfeather, Trustee",
});

export const quillfeather = defineFamily(
  {
    name: "quillfeather",
    number: 20,
    story:
      "Isaura Quillfeather runs a laboratory at a drug maker in South San Francisco, and her photo of the W-2 is so blurred that the tax withheld is read as a tenth of what it is. In May 2024 she used stock options and kept the shares, and the alternative minimum tax on them was most of the $52,081 that she owed in April 2025: she sold ferry shares from her first job to pay it. She used a small block of options in November 2025, asked payroll to withhold more, and gave a land trust shares where she used to write a check.",
    taxpayer: {
      first: "Isaura",
      last: "Quillfeather",
      dob: "05/30/1986",
      occupation: "Laboratory director",
    },
    phone: "650-555-0186",
    address: {
      street: "2240 Heron Slip Court",
      apt: "Unit 14",
      city: "Redwood City",
      state: "CA",
      zip: "94063",
      county: "San Mateo",
    },
    filingStatus: "single",
    sources: [
      /*
       * 24 pay periods: $12,958.33, and $13,606.25 from March 2025. A bonus each March, $38,412.00 and
       * $71,480.00, taxed at 22%. From May 2025 she has $700 more taken a period, and $50 more for
       * California. The picture hides the point and the last digit of box 2: 94909.08 is read as 9490.90.
       */
      source(
        "w-2",
        quorrinvale,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 349_411.92,
              pretax: 3900,
              deferred: 23_000,
              healthPlanCost: 9184.2,
              state: "CA",
            }),
            box2: 73_150.32,
            box17: 28_604.19,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 395_438.32,
              pretax: 4212,
              deferred: 23_500,
              healthPlanCost: 9877.44,
              state: "CA",
            }),
            box2: 94_909.08,
            box17: 33_884.4,
          },
        },
        { layout: "four-up", quality: "fuzzy", misread: { box2: 9490.9 } },
      ),
      /* 6,000 shares, each worth $35.68 more than she paid, and 480 worth $38.75 more. She has them all. */
      source("3921", quorrinvale, {
        lastYear: { box1: "03/02/2020", box2: "05/14/2024", box3: 6.12, box4: 41.8, box5: 6000 },
        thisYear: { box1: "02/15/2022", box2: "11/21/2025", box3: 18.45, box4: 57.2, box5: 480 },
      }),
      /* The fund behind boxes 12 and 13 holds bonds of California towns only. */
      source(
        "consolidated",
        "vellacott",
        {
          lastYear: {
            dividends: {
              box1a: 4102.37,
              box1b: 3518.9,
              box2a: 540.16,
              box12: 1988.42,
              box13: 104.36,
            },
            interest: { box1: 96.4 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "ravelsby-2024",
                  description: "180 sh Ravelsby Grain Terminals",
                  quantity: 180,
                  dateAcquired: "08/09/2019",
                  dateSold: "02/21/2024",
                  proceeds: 11_214.9,
                  costBasis: 7980.25,
                },
              },
            ],
          },
          thisYear: {
            dividends: {
              box1a: 4318.66,
              box1b: 3702.15,
              box2a: 612.4,
              box12: 2046.88,
              box13: 118.72,
            },
            interest: { box1: 84.21 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "lindqvale-2025",
                  description: "1,380 sh Lindqvale Ferries",
                  quantity: 1380,
                  dateAcquired: "10/22/2014",
                  dateSold: "04/10/2025",
                  proceeds: 139_214.36,
                  costBasis: 21_460.3,
                },
              },
            ],
          },
        },
        { layout: "columns" },
      ),
      source("1099-int", "copperline", {
        lastYear: { box1: 7214.55 },
        thisYear: { box1: 8512.37 },
      }),
      source(
        "k-1-1041",
        familyTrust,
        {
          lastYear: {
            boxes: [
              { box: "1", amount: 1412 },
              { box: "2a", amount: 6880 },
              { box: "2b", amount: 5904 },
              { box: "4a", amount: 3250 },
            ],
          },
          thisYear: {
            boxes: [
              { box: "1", amount: 1186 },
              { box: "2a", amount: 7145 },
              { box: "2b", amount: 6210 },
              { box: "4a", amount: 4480 },
            ],
          },
        },
        { printedAs: { thisYear: "QUILLFEATHER FAMILY TRUST DTD 03/11/2009" } },
      ),
    ],
    answers: [
      ["other", AMT_KEYS.isoSharesHeldAtYearEnd, true],
      ["other", AMT_KEYS.isoVestedNothingPaid, true],
      /* What the 2024 return does not print: no other exclusion items, losses or older credits. */
      ["other", PRIOR_YEAR_MINIMUM_TAX_KEYS.otherExclusionItems, 0],
      ["other", PRIOR_YEAR_MINIMUM_TAX_KEYS.minimumTaxCreditNolDeduction, 0],
      ["other", PRIOR_YEAR_MINIMUM_TAX_KEYS.creditCarryforward, 0],
      ["other", CA_PRIOR_YEAR_AMT_KEYS.creditCarryover, 0],
      ["other", PRIOR_YEAR_MINIMUM_TAX_KEYS.filedForm2555, false],
      ["other", PRIOR_YEAR_MINIMUM_TAX_KEYS.foreignTaxCredit, { method: "none" }],
      /* From the worksheet in her 2024 papers: 9,423 of qualified dividends and 7,025 of gains, then the rest. */
      [
        "other",
        PRIOR_YEAR_MINIMUM_TAX_KEYS.capitalGainWorksheet,
        { worksheet: "qualified_dividends_capital_gain", line4: 16_448, line5: 312_944 },
      ],
      ["k1", "k1.holding.quillfeather-family-trust-dtd-03-11-2009", { owner: "taxpayer" }],
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 86],
      ["ca_payments", CA_PAYMENT_KEYS.k1EstimatedTax, 0],
      ["state_local_tax", "state_local_tax.real_estate", 0],
      ["state_local_tax", "state_local_tax.personal_property", 298],
      ["state_local_tax", "state_local_tax.estimated_payments", 0],
      /* With the 2024 Form 540, on April 15, 2025. */
      ["state_local_tax", "state_local_tax.prior_year_balance_paid", 8474],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["charitable", "charitable.cash", 1875],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      [
        "charitable",
        makeNoncashGiftFactKey("orrisdale-shares"),
        {
          donee: {
            name: "Curlew Slough Land Trust",
            street: "17 Pickleweed Landing",
            city: "Alviso",
            state: "CA",
            zip: "95002",
          },
          propertyType: "publicly_traded_security",
          description: "160 shares of Orrisdale Optics, common stock",
          contributionDate: "11/18/2025",
          dateAcquired: "02/11/2019",
          howAcquired: "Purchase",
          costBasis: 3214.4,
          fairMarketValue: 9647.2,
          valuationMethod: "Average of high and low price",
        },
      ],
      ["mortgage", MORTGAGE_KEYS.interestForm1098, 0],
      ["medical", "medical.expenses_total", 0],
      ["misc_deductions", "misc_deductions.investment_fees", 0],
    ],
    decisions: { "decisions.itemize_vs_standard": "itemized" },
    lastYear: {
      form1040: {
        line1z: 322_512,
        line2a: 1988,
        line2b: 8723,
        line3a: 9423,
        line3b: 10_982,
        line7: 7025,
        line9: 349_242,
        line11: 349_242,
        line12: 19_850,
        line15: 329_392,
        line16: 82_372,
        line22: 124_215,
        line23: 2326,
        line24: 126_541,
        line25d: 74_460,
        line37: 52_081,
      },
      schedule2: { line2: 41_843, line11: 1310, line12: 1016, line21: 2326 },
      /* Line 5a: 28,604.19 withheld and 3,800.63 of SDI. */
      scheduleA: {
        line5a: 32_405,
        line5c: 312,
        line5d: 32_717,
        line5e: 10_000,
        line11: 9850,
        line14: 9850,
        line17: 19_850,
      },
      scheduleD: { line15: 7025, line16: 7025 },
      form540: {
        line17: 349_242,
        line19: 343_702,
        line31: 28_507,
        line48: 28_507,
        line61: 8571,
        line64: 37_078,
        line71: 28_604,
        line100: 8474,
      },
      other: [
        [
          "prior_year_return",
          "prior_year_return.form_6251",
          {
            ...{ returnYear: 2024, line1: 329_392, line2a: 10_000, line2g: 104 },
            ...{ line10: 82_372, line11: 41_843 },
          },
        ],
        [
          "prior_year_return",
          "prior_year_return.schedule_p_ca",
          {
            returnYear: 2024,
            amt: 8571,
            creditCarryover: 0,
            exclusions: {
              returnForm: "540",
              filingStatus: "single",
              taxableIncome: 343_702,
              exclusionItems: { standardDeduction: 5540 },
              regularTax: 28_507,
            },
          },
        ],
      ],
    },
  },
  expected,
  lastYearCheck,
);
