import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const marlpit = ownIssuer(16, 1, {
  id: "marlpit",
  name: "Marlpit Robotics Inc.",
  street: "2040 Servo Lantern Drive",
  city: "Long Beach",
  state: "CA",
  zip: "90806",
  phone: "562-555-0181",
});
/* The state's own name is not used. It mails Form 1099-G to nobody: the filer looks it up. */
const refundOffice = ownIssuer(16, 2, {
  id: "state-refunds",
  name: "State Income Tax Refund Office",
  street: "14 Civic Thrush Plaza",
  city: "Sacramento",
  state: "CA",
  zip: "95814",
  phone: "916-555-0182",
});

export const lindenvale = defineFamily(
  {
    name: "lindenvale",
    number: 16,
    story:
      "A firmware engineer in Long Beach sold most of his Bitcoin and Ether in 2025, on an exchange that sends the new Form 1099-DA and from a wallet of his own that is reported to nobody, and earned staking rewards in both places. In 2024 he itemized: the state tax, and $800 a month to his congregation. California paid some of that state tax back, and he has not mentioned that refund or this year's gifts.",
    taxpayer: {
      first: "Soren",
      last: "Lindenvale",
      dob: "06/03/1988",
      occupation: "Firmware engineer",
    },
    phone: "562-555-0183",
    address: {
      street: "655 Cormorant Bell Avenue",
      apt: "Unit 14",
      city: "Long Beach",
      state: "CA",
      zip: "90802",
      county: "Los Angeles",
    },
    filingStatus: "single",
    sources: [
      /*
       * 26 pay periods of $4,730.77, then of $5,346.16 after a promotion. $40 more of federal and
       * $75 more of state tax than the tables ask, each payday.
       */
      source(
        "w-2",
        marlpit,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 123_000.02,
              pretax: 2288,
              deferred: 7380.1,
              healthPlanCost: 8112,
              state: "CA",
            }),
            box2: 17_814.42,
            box17: 8393.84,
            earnings: {
              grossPay: 123_000.02,
              less: [
                {
                  label: "Health and dental plan",
                  amount: 2288,
                  boxes: ["box1", "box3", "box5", "box16"],
                },
              ],
            },
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 139_000.16,
              pretax: 2379,
              deferred: 11_120.2,
              healthPlanCost: 8580,
              state: "CA",
            }),
            box2: 20_406.88,
            box17: 9476.22,
            earnings: {
              grossPay: 139_000.16,
              less: [
                {
                  label: "Health and dental plan",
                  amount: 2379,
                  boxes: ["box1", "box3", "box5", "box16"],
                },
              ],
            },
          },
        },
        { layout: "stacked", quality: "hard-photo" },
      ),
      source(
        "consolidated",
        "stonequay",
        {
          lastYear: {
            dividends: { box1a: 1412.36, box1b: 1187.05 },
            interest: { box1: 312.44 },
            /* Sold to buy Ether. */
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "wendmoor-2024",
                  description: "310 sh Wendmoor Total Market Fund",
                  quantity: 310,
                  dateAcquired: "02/12/2019",
                  dateSold: "11/14/2024",
                  proceeds: 24_861.2,
                  costBasis: 12_447.9,
                },
              },
              {
                box: "partI.boxA",
                trade: {
                  tradeId: "tarnglass-2024",
                  description: "90 sh Tarnglass Optics",
                  quantity: 90,
                  dateAcquired: "03/06/2024",
                  dateSold: "11/14/2024",
                  proceeds: 2208.6,
                  costBasis: 3358.8,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 988.71, box1b: 846.3 },
            /* 15% and 24% of this income give 26,932 with cents and in whole dollars. */
            interest: { box1: 238.09 },
          },
        },
        { layout: "ledger" },
      ),
      source("1099-da", "coinhollow", {
        thisYear: {
          sales: [
            {
              box: "partI.boxH",
              trade: {
                tradeId: "sol-1",
                description: "Solana",
                quantity: 48,
                dateAcquired: "02/03/2025",
                dateSold: "06/20/2025",
                proceeds: 6768.12,
                costBasis: 9840.55,
              },
            },
            {
              /* Staking rewards of the spring: their basis is what was income then. */
              box: "partI.boxH",
              trade: {
                tradeId: "eth-rewards",
                description: "Ether",
                quantity: 0.2,
                dateAcquired: "04/30/2025",
                dateSold: "08/22/2025",
                proceeds: 942.04,
                costBasis: 362.18,
              },
            },
            {
              box: "partII.boxK",
              code: "4H95J0R2X",
              trade: {
                tradeId: "btc-1",
                description: "Bitcoin",
                quantity: 0.412,
                dateAcquired: "03/11/2021",
                dateSold: "07/14/2025",
                proceeds: 49_357.6,
                costBasis: 23_195.6,
              },
            },
            {
              box: "partII.boxK",
              trade: {
                tradeId: "eth-1",
                description: "Ether",
                quantity: 6.5,
                dateAcquired: "08/19/2022",
                dateSold: "08/22/2025",
                proceeds: 30_616.3,
                costBasis: 10_731.5,
              },
            },
            /*
             * Swapped for a dollar coin in the exchange's wallet app, where only he holds the keys:
             * the exchange lists it for him and reports it to nobody.
             */
            {
              box: "partII.boxL",
              trade: {
                tradeId: "wallet-eth",
                description: "Ether (own wallet)",
                quantity: 0.85,
                dateAcquired: "05/02/2024",
                dateSold: "10/06/2025",
                proceeds: 3978.42,
                costBasis: 2516.18,
              },
            },
          ],
        },
      }),
      /* Staking rewards: other income. */
      source("1099-misc", "coinhollow", { thisYear: { box3: 1846.72 } }),
      source("1099-g", refundOffice, { thisYear: { box2: 1163, box3: "2024" } }, { late: true }),
    ],
    answers: [
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 0],
      /* Rewards that his own wallet's stake earned, at the price of the day each came. */
      ["other_income", "other_income.digital_asset_income", 214.9],
      /* What else could go on Schedule A: with $11,116 of state tax and disability insurance it stays under $15,750. */
      ["state_local_tax", "state_local_tax.personal_property", 171],
      ["state_local_tax", "state_local_tax.real_estate", 0],
      ["mortgage", "mortgage.interest_form_1098", 0],
      ["medical", "medical.expenses_total", 0],
      /* None of the nine cases of the refund worksheet's exception. */
      ["other_income", "state_refund.pub_525_case", false],
    ],
    answersWhenAsked: [["charitable", "charitable.cash", 2150]],
    decisions: {
      "decisions.scope.has_digital_assets": true,
    },
    lastYear: {
      form1040: {
        line1z: 113_332,
        line2b: 312,
        line3a: 1187,
        line3b: 1412,
        line7: 11_263,
        line9: 126_319,
        line11: 126_319,
        line12: 19_506,
        line15: 106_813,
        /* Tax Table on 94,363: 15,816; 15% of 12,450 is 1,867.50. */
        line16: 17_684,
        line22: 17_684,
        line24: 17_684,
        line25d: 17_814,
        line34: 130,
      },
      /*
       * Line 5a: the $8,393.84 withheld and $1,327.83 of California disability insurance. With the
       * registration fee of the car it stays under $10,000, so the whole state tax was deducted.
       */
      scheduleA: {
        line5a: 9722,
        line5c: 184,
        line5d: 9906,
        line5e: 9906,
        line11: 9600,
        line14: 9600,
        line17: 19_506,
      },
      scheduleD: { line7: -1150, line15: 12_413, line16: 11_263 },
      form540: {
        line17: 126_319,
        line19: 116_535,
        line31: 7380,
        line48: 7231,
        line64: 7231,
        line71: 8394,
        line97: 1163,
      },
    },
  },
  expected,
  lastYearCheck,
);
