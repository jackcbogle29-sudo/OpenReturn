/*
 * The two passive activities: the condo they left in 2019, and a share of a friend's car washes.
 *
 *   2024   the condo stood empty for a month and lost $1,900; the car washes gave $2,914. A loss
 *          comes off passive income in full, so $1,014 is left and nothing is carried (Form 8582)
 *   2025   both earn, and no loss waits from an earlier year: nothing is held back. Form 8582 files
 *          all the same, for an overall gain (irs-8582-inst-2025::sec::what-s-new::b02)
 */

import { makeK1HoldingFactKey, type K1HoldingFactValue } from "../../../../src/facts/index.js";
import { source } from "../family.js";
import type { FactDraft } from "../formTypeSpec.js";
import { ownIssuer } from "../issuers.js";

const CAR_WASHES = ownIssuer(8, 3, {
  id: "suds-harrow",
  name: "Suds Harrow Car Wash Partners LP",
  spellings: ["SUDS HARROW CAR WASH PARTNERS, L.P."],
  street: "2750 Bubble Heron Avenue",
  city: "Bakersfield",
  state: "CA",
  zip: "93301",
  phone: "661-555-0196",
});

/* What a California partnership sends with the federal Schedule K-1. */
const californiaK1 = (ordinaryIncome: number, interest: number) => [
  {
    heading: "California Schedule K-1 (565) equivalent",
    lines: [
      { text: "Line 1, column (e): ordinary income, California source", amount: ordinaryIncome },
      { text: "Line 5, column (e): interest", amount: interest },
      { text: "Column (c), California adjustments: none on any line." },
      { text: "The partnership did not elect the pass-through entity tax for this year." },
    ],
  },
];

/*
 * Rafael's college roommate runs three of them; he put in $45,000 in January 2021. Item L is on
 * the tax basis: boxes 1 and 5, less box 18 C and the distributions. The debt is the mortgage of
 * the first site. A change of prices and a fourth tunnel lifted 2025.
 */
export const carWashes = source(
  "k-1-1065",
  CAR_WASHES,
  {
    both: {
      publiclyTraded: false,
      partnerType: "limited",
      profitPercent: 4,
      lossPercent: 4,
      capitalPercent: 4,
      contributedBuiltInGainProperty: false,
    },
    lastYear: {
      liabilitiesAtStart: { qualifiedNonrecourseFinancing: 61_240 },
      liabilitiesAtEnd: { qualifiedNonrecourseFinancing: 58_915 },
      capitalAccount: {
        beginning: 43_118,
        currentYearNetIncome: 2955,
        otherIncreaseOrDecrease: -58,
        withdrawalsAndDistributions: 3200,
        ending: 42_815,
      },
      boxes: [
        { box: "1", amount: 2914 },
        { box: "5", amount: 41 },
        { box: "18", code: "C", amount: 58 },
        { box: "19", code: "A", amount: 3200 },
        { box: "20", code: "Z" },
        { box: "20", code: "AG", amount: 121_655 },
      ],
      section199A: {
        businessName: "Suds Harrow Car Wash",
        qualifiedBusinessIncome: 2914,
        w2Wages: 17_655,
        qualifiedPropertyUbia: 98_220,
        specifiedService: false,
      },
      supplement: californiaK1(2914, 41),
    },
    thisYear: {
      liabilitiesAtStart: { qualifiedNonrecourseFinancing: 58_915 },
      liabilitiesAtEnd: { qualifiedNonrecourseFinancing: 56_447 },
      capitalAccount: {
        beginning: 42_815,
        currentYearNetIncome: 9820,
        otherIncreaseOrDecrease: -64,
        withdrawalsAndDistributions: 5600,
        ending: 46_971,
      },
      boxes: [
        { box: "1", amount: 9762 },
        { box: "5", amount: 58 },
        { box: "18", code: "C", amount: 64 },
        { box: "19", code: "A", amount: 5600 },
        { box: "20", code: "Z" },
        { box: "20", code: "AG", amount: 163_204 },
      ],
      section199A: {
        businessName: "Suds Harrow Car Wash",
        qualifiedBusinessIncome: 9762,
        w2Wages: 18_940,
        qualifiedPropertyUbia: 131_485,
        specifiedService: false,
      },
      supplement: californiaK1(9762, 58),
    },
  },
  {
    layout: "software",
    to: "spouse",
    printedAs: { thisYear: "SUDS HARROW CAR WASH PARTNERS, L.P." },
  },
);

/* The basis at the start is the capital account and the share of the debt: 42,815 + 58,915. */
const carWashAnswers: K1HoldingFactValue = {
  owner: "spouse",
  materiallyParticipated: false,
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 101_730,
  californiaScheduleEAdjustment: 0,
};

export const CONDO = "1150 Marlinspike Way, Unit 214, Long Beach, CA 90802";

/* $187,600 at 3.75% over 30 years from March 2020, $868.80 a month. */
export const condoMortgage = source(
  "1098",
  "cedar-gate",
  {
    both: { box3: "03/18/2020", box8PropertyAddress: CONDO },
    lastYear: { box1: 6468.49, box2: 174_294.77 },
    thisYear: { box1: 6317.54, box2: 170_337.66 },
  },
  { to: "joint", noFacts: true, quality: "scan" },
);

/*
 * Bought in May 2011 for $262,000, 36% of it the land; a kitchen in 2015 for $18,400. Let since
 * August 2019, when it was worth more than that: 167,680 + 18,400 = 186,080 over 27.5 years is
 * $6,766.55 a year, in California too. They look after it themselves.
 *
 * 2024: 11 months at $2,050. Dues 4,776, insurance 742.10, interest 6,468.49, painting and
 * cleaning 1,145, repairs 640.25, taxes 3,912.44.
 * 2025: the new tenant pays $2,095.
 */
const condo: FactDraft = [
  "rental",
  "rental.property.marlinspike",
  {
    owner: "joint",
    propertyType: "single_family",
    address: {
      street: "1150 Marlinspike Way, Unit 214",
      city: "Long Beach",
      state: "CA",
      zip: "90802",
    },
    fairRentalDays: 365,
    personalUseDays: 0,
    averageCustomerUseDays: 365,
    rentsReceived: 25_140,
    expenses: {
      insurance: 801.35,
      mortgageInterest: 6317.54,
      repairs: 964.55,
      taxes: 3986.71,
      other: 4992,
      otherDescription: "Homeowners association dues",
    },
    depreciation: { priorYearMacrs: 6766.55, assets: [] },
    activeParticipation: true,
    materiallyParticipated: false,
    allInvestmentAtRisk: true,
    qualifiedBusiness: false,
    priorYearUnallowedLoss: 0,
  },
];

export const passiveAnswers: FactDraft[] = [
  condo,
  ["rental", "rental.payments_require_1099", false],
  ["rental", "rental.real_estate_professional", false],
  ["k1", makeK1HoldingFactKey("suds-harrow-car-wash-partners-l-p"), carWashAnswers],
];
