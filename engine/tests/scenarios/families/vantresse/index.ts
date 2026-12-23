import { makeEstimatedTaxPaymentFactKey, MORTGAGE_KEYS } from "../../../../src/facts/index.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { pay } from "../pay.js";
import { brokerage } from "./brokerage.js";
import { expected } from "./expected.js";
import { carriedFrom2024, fundAnswers, funds } from "./funds.js";
import { lastYearCheck } from "./lastYear.js";

export const vantresse = defineFamily(
  {
    name: "vantresse",
    number: 5,
    story:
      "A Florida executive with a stock plan, a spouse at home, three children and stakes in private funds with near names. Thornlake Fund I turned from a loss to a profit in 2025, and that profit frees part of the losses held back since 2023. Fund II's K-1 comes late, as a scan of the paper one; a third fund sent its final K-1 for 2024. Corinne paid estimated tax in both years and has not mentioned it for 2025.",
    taxpayer: {
      first: "Corinne",
      last: "Vantresse",
      dob: "09/22/1975",
      occupation: "Chief operating officer",
    },
    spouse: { first: "Anders", last: "Vantresse", dob: "03/14/1977", occupation: "Homemaker" },
    dependents: [
      { first: "Philippa", last: "Vantresse", dob: "04/11/2011", relationship: "Daughter" },
      { first: "August", last: "Vantresse", dob: "07/30/2014", relationship: "Son" },
      { first: "Linnea", last: "Vantresse", dob: "12/02/2017", relationship: "Daughter" },
    ],
    phone: "813-555-0155",
    address: { street: "2216 Lantern Cay Drive", city: "Tampa", state: "FL", zip: "33629" },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * 2024: salary 415,000, bonus 186,750, 1,950 shares vested at $58.42 and at $63.17, $810 of
       * life insurance. 2025: salary 430,000, bonus 201,240, 2,140 shares at $66.85 and at $71.26,
       * $1,242 of life insurance. Before tax: 26 health premiums and the health account's limit.
       * She turned 50 in 2025, so $7,500 more went to the 401(k), and the insurance costs more.
       * Box 2: the 22% flat rate on bonus and shares, which is less than her tax. So she pays
       * estimated tax.
       */
      source(
        "w-2",
        "halvergate",
        {
          lastYear: {
            ...pay("lastYear", { gross: 839_660.5, pretax: 9479.52, deferred: 23_000 }),
            box2: 164_128.77,
            box12: [
              { code: "C", amount: 810 },
              { code: "D", amount: 23_000 },
              { code: "DD", amount: 24_816.48 },
            ],
            box14: [{ label: "RSU", amount: 237_100.5 }],
            controlNumber: "000318",
          },
          thisYear: {
            ...pay("thisYear", { gross: 928_037.4, pretax: 10_014.5, deferred: 31_000 }),
            box2: 181_144.91,
            box12: [
              { code: "C", amount: 1242 },
              { code: "D", amount: 31_000 },
              { code: "DD", amount: 26_304.96 },
            ],
            box14: [{ label: "RSU", amount: 295_555.4 }],
            controlNumber: "000318",
          },
        },
        { layout: "four-up" },
      ),
      ...funds,
      brokerage,
      /* Opened in February 2025, with one for the children's savings. */
      source(
        "1099-int",
        "alderstone",
        {
          thisYear: {
            box1: 2306.18,
            accounts: [
              { accountNumber: "****7731", description: "High Yield Savings", box1: 2281.44 },
              { accountNumber: "****7749", description: "Youth Savings", box1: 24.74 },
            ],
          },
        },
        { layout: "letter", to: "joint" },
      ),
      /* $1,240,000 for 30 years at 2.875%, first payment July 1, 2021: $5,144.67 a month. */
      source(
        "1098",
        "winterbourne",
        {
          both: { box3: "05/21/2021", box7SameAddress: true },
          lastYear: { box1: 33_336.14, box2: 1_172_467.9 },
          thisYear: { box1: 32_508.83, box2: 1_144_068 },
        },
        { layout: "irs", to: "joint" },
      ),
    ],
    answers: [
      ...fundAnswers,
      ["foreign_tax_credit", "foreign_tax_credit.some_tax_not_creditable", false],
      ["medical", "medical.expenses_total", 3412.6],
      ["state_local_tax", "state_local_tax.estimated_payments", 0],
      ["state_local_tax", "state_local_tax.prior_year_balance_paid", 0],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["state_local_tax", "state_local_tax.real_estate", 16_690.37],
      ["state_local_tax", "state_local_tax.personal_property", 0],
      ["charitable", "charitable.cash", 22_800],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      ["charitable", "charitable.noncash", 0],
      ["charitable", "charitable.carryover", 0],
      ["mortgage", MORTGAGE_KEYS.averageBalanceGrandfathered, 0],
      ["mortgage", MORTGAGE_KEYS.averageBalanceAcquisitionBefore2018, 0],
      /* The middle of 1,144,068.00 on January 1 and 1,114,840.79 on December 31. */
      ["mortgage", MORTGAGE_KEYS.averageBalanceAcquisitionAfter2017, 1_129_454.4],
      ["mortgage", MORTGAGE_KEYS.averageBalanceAllMortgages, 1_129_454.4],
    ],
    answersWhenAsked: ["2025-04-14", "2025-06-13", "2025-09-15", "2026-01-15"].map((date) => [
      "estimated_payments",
      makeEstimatedTaxPaymentFactKey(date),
      { date, amount: 15_500 },
    ]),
    decisions: { "decisions.itemize_vs_standard": "itemized" },
    lastYear: {
      form1040: {
        line1z: 807_181,
        line2a: 2964,
        line2b: 7117,
        line3a: 10_322,
        line3b: 15_063,
        line7: 37_021,
        line9: 866_382,
        line11: 866_382,
        line12: 53_115,
        line13: 408,
        line15: 812_859,
        line16: 219_136,
        line20: 187,
        line22: 218_949,
        line23: 7472,
        line24: 226_421,
        line25d: 169_800,
        /* Four payments of $14,000. */
        line26: 56_000,
        line37: 621,
      },
      schedule2: { line11: 5222, line12: 2250, line21: 7472 },
      schedule3: { line1: 187, line8: 187 },
      /* Line 8a: 750,000 of an average 1,158,267.95 is 0.648. Line 11: 21,350 and Fund I's 163. */
      scheduleA: {
        line5b: 16_204,
        line5d: 16_204,
        line5e: 10_000,
        line8a: 21_602,
        line11: 21_513,
        line14: 21_513,
        line17: 53_115,
      },
      scheduleD: { line7: 1768, line15: 35_253, line16: 37_021 },
      k1s: carriedFrom2024,
    },
  },
  expected,
  lastYearCheck,
);
