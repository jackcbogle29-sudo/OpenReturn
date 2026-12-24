import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

/*
 * 24 acres near Fallon, sold on September 15, 2022 for $480,000 to pay what the
 * restaurant owed: $48,000 down, and a note of $432,000 at 6% in 96 payments of
 * $5,677.10 from October 2022. Principal so far: $10,604.15, $44,039.44 and
 * $46,755.72; $49,639.51 in 2025. 60% of it is gain: 480,000 - 168,000 - 24,000,
 * over 480,000.
 */
const NOTE = {
  payer: "Delmer Ashbraid (land note)",
  interest: { lastYear: 21_369.48, thisYear: 18_485.69 },
  principal2025: 49_639.51,
  principalBefore: 149_399.31,
};

/*
 * The restaurant's loss of 2022 was $214,890; the 2023 return used $43,448 of
 * it. The 2024 return used 80% of $135,864, its income less the standard
 * deduction, which is $108,691.
 */
const LOSS_LEFT = { yearOfLoss: 2022, carryoverTo2025: 62_751 };

export const tamsinger = defineFamily(
  {
    name: "tamsinger",
    number: 23,
    story:
      "A single man in Reno who cooked for the Navy at Fallon, opened a restaurant, closed it in 2022 and sold 24 acres to pay its debts. He lives on the buyer's monthly payments, trades futures and plays the slots; the VA looks after his health. He won $24,950 in two jackpots, and the casino's own statement counts $12,319 of losses on his other visits: less than the standard deduction, so it saves him nothing. His best year of trading became his worst, and he says that nothing is left of the restaurant's loss, which last year's return carries on.",
    taxpayer: {
      first: "Leopold",
      last: "Tamsinger",
      dob: "11/02/1968",
      occupation: "Commodities trader",
    },
    phone: "775-555-0191",
    address: {
      street: "4810 Dry Sextant Drive",
      apt: "Apt 214",
      city: "Reno",
      state: "NV",
      zip: "89509",
    },
    filingStatus: "single",
    sources: [
      /* Corn and crude oil. Box 9 is what the open contracts had gained by the last day of the year before. */
      source("1099-b-futures", "vellacott", {
        lastYear: { box8: 87_310.5, box9: -1204, box10: 3893.25, box11: 92_407.75 },
        thisYear: { box8: -38_112.75, box9: 3893.25, box10: -640, box11: -42_646 },
      }),
      /* On the cash that backs the contracts: there is less of it after such a year. */
      source(
        "1099-int",
        "vellacott",
        { lastYear: { box1: 1905.22 }, thisYear: { box1: 1214.6 } },
        { printedAs: { lastYear: "VELLACOTT" } },
      ),
      source(
        "w-2g",
        "silver-juniper",
        {
          both: { box3: "Slot machine" },
          lastYear: { box1: 4310, box2: "03/09/2024" },
          thisYear: { box1: 6200, box2: "05/17/2025" },
        },
        { quality: "photo" },
      ),
      source(
        "w-2g",
        "silver-juniper",
        { thisYear: { box1: 18_750, box2: "10/11/2025", box3: "Slot machine" } },
        { id: "silver-juniper-october" },
      ),
      source("1099-int", "juniper-flat", {
        lastYear: { box1: 2418.66 },
        thisYear: { box1: 1987.03 },
      }),
    ],
    answers: [
      /* The buyer of the land sends no form. */
      [
        "investment_income",
        "account.fallon-land-note.interest",
        { payerName: NOTE.payer, box1: NOTE.interest.thisYear },
      ],
      [
        "capital_gains",
        "installment_sale.fallon-land",
        {
          description: "24 acres of vacant land, Churchill County, NV",
          propertyCode: 4,
          dateAcquired: "2009-04-22",
          dateSold: "2022-09-15",
          use: "capital_asset",
          sellingPriceDeterminable: true,
          sellingPrice: 480_000,
          costOrOtherBasis: 168_000,
          expensesOfSale: 24_000,
          paymentsThisYear: NOTE.principal2025,
          paymentsPriorYears: NOTE.principalBefore,
        },
      ],
      /*
       * From the casino's win and loss statement for his player's card. With the sales tax, the
       * only other thing he could itemize, it stays under $15,750. His health care is the VA's.
       */
      ["other", "gambling.losses", 12_318.75],
      ["other", "nol.carryovers", []],
      /*
       * It could go back only to years with a gain on futures, and the restaurant's
       * loss left no tax in those to give back.
       */
      ["capital_gains", "capital_gains.form_6781_loss_carryback", { elects: false }],
    ],
    answersWhenAsked: [["other", "nol.carryovers", [LOSS_LEFT]]],
    lastYear: {
      form1040: {
        line2b: 25_693,
        line7: 120_461,
        line8: -104_381,
        line9: 41_773,
        line11: 41_773,
        line12: 14_600,
        /* All of it is long-term gain, taxed at 0% below $47,025: no tax, and none was withheld. */
        line15: 27_173,
      },
      schedule1: { line8a: -108_691, line10: -104_381 },
      /* Futures: 40% of $92,408 short-term and 60% long-term. The land adds $28,053. */
      scheduleD: { line7: 36_963, line15: 83_498, line16: 120_461 },
      other: [
        [
          "prior_year_return",
          "prior_year_return.nol",
          { returnYear: 2024, carryovers: [LOSS_LEFT] },
        ],
      ],
      noDocument: {
        line7: {
          amount: 28_053.43,
          why: "The year's part of the gain on the land: 60% of $46,755.72.",
        },
        line2b: {
          amount: NOTE.interest.lastYear,
          payer: NOTE.payer,
          why: "The buyer of the land pays it and sends no form.",
        },
      },
    },
  },
  expected,
  lastYearCheck,
);
