import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const CREDIT_UNION = ownIssuer(7, 1, {
  id: "chalk-hollow",
  name: "Chalk Hollow Teachers Credit Union",
  street: "1190 Blackboard Mesquite Road",
  city: "San Antonio",
  state: "TX",
  zip: "78216",
  phone: "210-555-0187",
});

export const pellingrove = defineFamily(
  {
    name: "pellingrove",
    number: 7,
    story:
      "A retired teacher in San Antonio, 68 and a widow since 2016, lives on her pension and on Social Security that began in June 2024. New teeth and her gifts to the church made it worth itemizing for 2024, by $218; for 2025 the standard deduction is far more. She keeps everything and has it all in hand: nothing here is worth a question.",
    taxpayer: {
      first: "Rosalind",
      last: "Pellingrove",
      dob: "05/22/1957",
      occupation: "Retired teacher",
    },
    phone: "210-555-0114",
    address: {
      street: "318 Cottonwren Lane",
      city: "San Antonio",
      state: "TX",
      zip: "78217",
    },
    filingStatus: "single",
    sources: [
      /*
       * $3,689.00 a month since July 2023, with no yearly increase. She bought two years of service
       * with $10,920 of taxed money: over 210 payments, $52.00 of each is not taxed again. The plan
       * withholds by her Form W-4P, single: $271.11 a month, then $266.57.
       */
      source(
        "1099-r",
        "caprock-educators",
        {
          both: { box1: 44_268, box2a: 43_644, box5: 624, box7: "7", box7IraSepSimple: false },
          lastYear: { box4: 3253.32 },
          thisYear: { box4: 3198.84 },
        },
        { layout: "irs", quality: "scan", printedAs: { thisYear: "CAPROCK EDUCATORS RET PLAN" } },
      ),
      /*
       * Claimed at 67, from May 2024 on, and paid a month later: seven payments of $1,214.00, then
       * twelve of $1,244.30 (2.5% more). She owed $874 in April 2025, so 7% is withheld since: nine
       * times $87.10. Medicare Part B comes out of each payment: seven of $174.70, then twelve of
       * $185.00. Before June 2024 she paid it herself.
       */
      source(
        "ssa-1099",
        "ssa",
        {
          both: { box4: 0 },
          lastYear: { box3: 8498, box5: 8498, box6: 0, medicarePremiums: 1222.9 },
          thisYear: { box3: 14_931.6, box5: 14_931.6, box6: 783.9, medicarePremiums: 2220 },
        },
        { quality: "photo" },
      ),
      /* The certificate came due in June 2025 and was renewed at a lower rate. */
      source(
        "1099-int",
        CREDIT_UNION,
        {
          lastYear: {
            box1: 2214.36,
            accounts: [
              {
                accountNumber: "****6604",
                description: "24-Month Share Certificate",
                box1: 1548.9,
              },
              { accountNumber: "****6620", description: "Money Market Shares", box1: 656.15 },
              { accountNumber: "****6612", description: "Apple Checking", box1: 9.31 },
            ],
          },
          thisYear: {
            box1: 1660.2,
            accounts: [
              {
                accountNumber: "****6604",
                description: "24-Month Share Certificate",
                box1: 1126.42,
              },
              { accountNumber: "****6620", description: "Money Market Shares", box1: 525.03 },
              { accountNumber: "****6612", description: "Apple Checking", box1: 8.75 },
            ],
          },
        },
        { layout: "letter" },
      ),
    ],
    answers: [
      /* Medicare $2,220.00, the supplement plan $1,938.00, drugs $440.40, and a dentist $412.00. */
      ["medical", "medical.expenses_total", 5010.4],
      ["state_local_tax", "state_local_tax.real_estate", 5203.88],
      /* $125 each Sunday to her church. */
      ["charitable", "charitable.cash", 6500],
      ["charitable", "charitable.noncash", 240],
    ],
    lastYear: {
      form1040: {
        line2b: 2214,
        line5b: 43_644,
        line6a: 8498,
        line6b: 7223,
        line9: 53_081,
        line11: 53_081,
        line12: 16_768,
        line15: 36_313,
        line16: 4127,
        line22: 4127,
        line24: 4127,
        line25d: 3253,
        line37: 874,
      },
      /*
       * Line 1: Medicare 2,096, the supplement plan 1,778, drugs 414, glasses 340, two implants 2,980.
       * Line 5a: the 2024 table for Texas, one person, $50,000 to $60,000, is $710; San Antonio's 2% adds
       * 710 x 2 / 6.25 = $227.
       */
      scheduleA: {
        electedGeneralSalesTax: true,
        line1: 7609,
        line4: 3628,
        line5a: 937,
        line5b: 5318,
        line5d: 6255,
        line5e: 6255,
        line11: 6500,
        line12: 385,
        line14: 6885,
        line17: 16_768,
      },
      packet: { lines: { scheduleA: { line2: 53_081, line3: 3981 } } },
    },
  },
  expected,
  lastYearCheck,
);
