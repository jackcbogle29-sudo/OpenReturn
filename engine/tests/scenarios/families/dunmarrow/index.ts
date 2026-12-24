import {
  ADJUSTMENT_KEYS,
  makeEstimatedTaxPaymentFactKey,
  type BusinessFactValue,
  type SelfEmployedHealthPlanFactValue,
} from "../../../../src/facts/index.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const BUSINESS = "dunmarrow-water-and-permits";

const MINE = ownIssuer(9, 1, {
  id: "greasewood",
  name: "Greasewood Basin Minerals Inc.",
  street: "2280 Tailings Bluff Road",
  city: "Elko",
  state: "NV",
  zip: "89801",
  phone: "775-555-0191",
});
const POWER_PLANT = ownIssuer(9, 2, {
  id: "tufa-ridge",
  name: "Tufa Ridge Geothermal LLC",
  street: "615 Steam Lantern Way",
  city: "Fallon",
  state: "NV",
  zip: "89406",
  phone: "775-555-0192",
});
const ENGINEERS = ownIssuer(9, 3, {
  id: "pyrite-lantern",
  name: "Pyrite Lantern Engineering LLC",
  street: "77 Assayer Finch Street, Suite 210",
  city: "Reno",
  state: "NV",
  zip: "89502",
  phone: "775-555-0193",
});

/*
 * What he was paid in 2025, from his books: 96,400.00 and 61,250.00 by check, 52,830.00 by card, and
 * 450.00 for a morning's talk at a well drillers' meeting, too little for a form. The engineers
 * pay by card since January and sent a Form 1099-NEC as before: its 48,330.00 is in the card
 * receipts, which also hold 4,500.00 of laboratory bills that he passed on.
 */
const business: BusinessFactValue = {
  owner: "taxpayer",
  activity: "Environmental and water-rights consulting",
  code: "541620",
  name: "Dunmarrow Water & Permits",
  accountingMethod: "cash",
  materiallyParticipated: true,
  startedThisYear: false,
  /* The laboratory is a corporation, the rent goes to an agent, and he pays his accountant by card. */
  paymentsRequire1099: false,
  sellsGoods: false,
  grossReceipts: 210_930,
  expenses: {
    insurance: 3180,
    legalAndProfessional: 1450,
    office: 1126.4,
    supplies: 842.15,
    taxesAndLicenses: 700,
    travel: 4318.6,
    /* Half of 1,222.70. */
    deductibleMeals: 611.35,
  },
  otherExpenses: [
    { description: "Laboratory analyses", amount: 4500 },
    { description: "Mapping software", amount: 2988 },
    { description: "Business phone", amount: 1104 },
  ],
  vehicles: [
    {
      placedInService: "2022-05-09",
      businessMiles: 9480,
      commutingMiles: 0,
      otherMiles: 5215,
      standardMileageRate: true,
      parkingAndTolls: 212.5,
      availableForPersonalUse: true,
      anotherVehicleAvailable: false,
      hasEvidence: true,
      evidenceIsWritten: true,
    },
  ],
  depreciation: {
    assets: [
      {
        description: "Satellite survey receiver",
        placedInService: "2025-03-18",
        cost: 11_840,
        recoveryClass: "5_year",
        method: "200DB",
        convention: "HY",
        acquiredAfterJanuary19: true,
      },
      {
        description: "Standing desk and shelves",
        placedInService: "2025-08-06",
        cost: 2360,
        recoveryClass: "7_year",
        method: "200DB",
        convention: "HY",
        section179Elected: 2360,
        acquiredAfterJanuary19: true,
      },
    ],
    /* Water samplers of 2023, 9,600.00: 80% was taken then, and 19.2% of the other 1,920.00 now. */
    priorYearMacrs: 368.64,
    /*
     * Line 11, the year's profit before the desk: 210,930.00 less 12,228.50 and 8,592.00 of expenses,
     * 6,848.50 for the car, 12,208.64 of other depreciation and 4,994.59 for the home office.
     */
    section179BusinessIncome: 166_057.77,
  },
  /* One room of a rented house, at 2,650.00 a month. */
  homeOfficeActual: {
    businessSquareFeet: 240,
    homeSquareFeet: 1920,
    allGrossIncomeFromHome: true,
    ownsHome: false,
    direct: { repairsAndMaintenance: 485 },
    indirect: { rent: 31_800, insurance: 312, utilities: 3964.72 },
  },
  specifiedService: true,
};

const healthPlan: SelfEmployedHealthPlanFactValue = {
  description: "Silver State PPO, bought from the insurer",
  establishedUnder: { kind: "schedule_c", factKey: `business.${BUSINESS}` },
  /* $612.40 a month. */
  healthPremiums: 7348.8,
  throughMarketplace: false,
};

export const dunmarrow = defineFamily(
  {
    name: "dunmarrow",
    number: 9,
    story:
      "A water-rights consultant in Reno works from a rented house for a mine, a geothermal plant and an engineering firm. The firm began to pay by card in 2025 and still sent a Form 1099-NEC, so $48,330 is on two forms. He put $24,000 in his SEP-IRA for 2024 and says nothing of it for 2025.",
    taxpayer: {
      first: "Calder",
      last: "Dunmarrow",
      dob: "11/03/1979",
      occupation: "Environmental consultant",
    },
    phone: "775-555-0131",
    address: { street: "4410 Sagehen Hollow Court", city: "Reno", state: "NV", zip: "89511" },
    filingStatus: "single",
    sources: [
      source(
        "1099-nec",
        MINE,
        {
          both: { businessId: BUSINESS },
          lastYear: { box1: 88_200 },
          thisYear: { box1: 96_400 },
        },
        { quality: "photo" },
      ),
      source(
        "1099-nec",
        POWER_PLANT,
        {
          both: { businessId: BUSINESS },
          lastYear: { box1: 57_900 },
          thisYear: { box1: 61_250 },
        },
        { quality: "fuzzy" },
      ),
      source("1099-nec", ENGINEERS, {
        both: { businessId: BUSINESS },
        lastYear: { box1: 45_260 },
        thisYear: { box1: 48_330 },
      }),
      /*
       * Twelve invoices of the engineers, $4,027.50 a month and five laboratory bills, all paid
       * through a link: no card was swiped.
       */
      source("1099-k", "swiftlark", {
        thisYear: {
          businessId: BUSINESS,
          filerType: "payment_settlement_entity",
          transactionType: "payment_card",
          box1a: 52_830,
          box1b: 52_830,
          box2: "8999",
          box3: 12,
          months: [
            4027.5, 4027.5, 4927.5, 4027.5, 5277.5, 4027.5, 4677.5, 4027.5, 5127.5, 4027.5, 4627.5,
            4027.5,
          ],
        },
      }),
      /* A certificate of three years at 4.25%, bought in 2023. Its interest stays in it. */
      source("1099-int", "juniper-flat", {
        lastYear: { box1: 1229.1 },
        thisYear: { box1: 1281.34 },
      }),
    ],
    answers: [
      ["self_employment", `business.${BUSINESS}`, business],
      ["health_coverage", "se_health_plan.silver-state-ppo", healthPlan],
      /* A little over a quarter of the 2024 tax each time: no penalty, whatever 2025 brings. */
      ...["2025-04-15", "2025-06-16", "2025-09-15", "2026-01-15"].map(
        (date): [string, string, unknown] => [
          "estimated_payments",
          makeEstimatedTaxPaymentFactKey(date),
          { date, amount: 8140 },
        ],
      ),
    ],
    answersWhenAsked: [["adjustments", ADJUSTMENT_KEYS.selfEmployedPlanDeduction, 27_500]],
    lastYear: {
      form1040: {
        line2b: 1229,
        line8: 148_216,
        line9: 149_445,
        line10: 41_371,
        line11: 108_074,
        line12: 14_600,
        line13: 18_695,
        line15: 74_779,
        line16: 11_504,
        line22: 11_504,
        line23: 20_942,
        line24: 32_446,
        /* Four payments of $8,200. */
        line26: 32_800,
        line34: 354,
      },
      schedule1: {
        line3: 148_216,
        line10: 148_216,
        line15: 10_471,
        line16: 24_000,
        line17: 6900,
        line26: 41_371,
      },
      schedule2: { line4: 20_942, line21: 20_942 },
      businesses: [
        {
          name: "Dunmarrow Water & Permits",
          principalBusiness: "Environmental and water-rights consulting",
          businessCode: "541620",
          owner: "taxpayer",
        },
      ],
    },
  },
  expected,
  lastYearCheck,
);
