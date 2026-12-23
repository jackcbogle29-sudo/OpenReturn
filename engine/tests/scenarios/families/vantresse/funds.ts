/*
 * The three private funds: their Schedules K-1, and what the owner answers about them.
 *
 * Item L is on the tax basis. Net income is boxes 1, 2, 5, 6a, 8 and 9a less box 13. Nondeductible
 * expenses (box 18 C) are the other decrease. Each ending balance is the next year's beginning one.
 *
 * The passive losses, on Form 8582:
 *   2023   $12,905 of Fund II's loss is left
 *   2024   Fund I loses $9,212 and Fund II $46,730. No passive income, so all of it is held back:
 *          $9,212 for Fund I and $12,905 + $46,730 = $59,635 for Fund II
 *   2025   Fund I earns $41,266 and Fund II loses $23,918
 */

import { makeK1HoldingFactKey, type K1HoldingFactValue } from "../../../../src/facts/index.js";
import { source } from "../family.js";
import type { FactDraft } from "../formTypeSpec.js";

/* Sold all but one of its companies. The last one is a distributor: a trade or business. */
const fundI = source(
  "k-1-1065",
  "thornlake-i",
  {
    both: {
      publiclyTraded: false,
      partnerType: "limited",
      profitPercent: 0.5556,
      lossPercent: 0.5556,
      contributedBuiltInGainProperty: false,
    },
    lastYear: {
      capitalPercent: 0.5389,
      capitalAccount: {
        beginning: 184_306,
        currentYearNetIncome: 7997,
        otherIncreaseOrDecrease: -288,
        withdrawalsAndDistributions: 22_500,
        ending: 169_515,
      },
      boxes: [
        { box: "1", amount: -9212 },
        { box: "5", amount: 1318 },
        { box: "6a", amount: 2906 },
        { box: "6b", amount: 2311 },
        { box: "8", amount: -1472 },
        { box: "9a", amount: 14_620 },
        { box: "13", code: "A", amount: 163 },
        { box: "18", code: "C", amount: 288 },
        { box: "19", code: "A", amount: 22_500 },
        { box: "20", code: "Z" },
        { box: "20", code: "AG", amount: 318_442 },
      ],
      section199A: {
        businessName: "Corvane Dental Supply LLC",
        qualifiedBusinessIncome: -8906,
        w2Wages: 10_418,
        qualifiedPropertyUbia: 58_204,
        specifiedService: false,
      },
    },
    thisYear: {
      capitalPercent: 0.5402,
      capitalAccount: {
        beginning: 169_515,
        currentYearNetIncome: 82_697,
        otherIncreaseOrDecrease: -341,
        withdrawalsAndDistributions: 48_000,
        ending: 203_871,
      },
      boxes: [
        { box: "1", amount: 41_266 },
        { box: "5", amount: 1107 },
        { box: "6a", amount: 3184 },
        { box: "6b", amount: 2590 },
        { box: "8", amount: 412 },
        { box: "9a", amount: 36_915 },
        { box: "13", code: "A", amount: 187 },
        { box: "18", code: "C", amount: 341 },
        { box: "19", code: "A", amount: 48_000 },
        { box: "20", code: "Z" },
        { box: "20", code: "AG", amount: 402_917 },
      ],
      section199A: {
        businessName: "Corvane Dental Supply LLC",
        qualifiedBusinessIncome: 39_871,
        w2Wages: 11_386,
        qualifiedPropertyUbia: 61_730,
        specifiedService: false,
      },
    },
  },
  /* One letter from the name that Fund II's K-1 printed for 2024. */
  { layout: "software", printedAs: { thisYear: "THORNLAKE PARTNERS FUND I, L.P." } },
);

/*
 * Warehouses, let to one tenant each on net leases: no trade or business, so its loss is not in
 * the section 199A statement. That has the dividends of its real estate trust only.
 */
const fundII = source(
  "k-1-1065",
  "thornlake-ii",
  {
    both: {
      publiclyTraded: false,
      partnerType: "limited",
      profitPercent: 0.5,
      lossPercent: 0.5,
      contributedBuiltInGainProperty: false,
    },
    lastYear: {
      capitalPercent: 0.4871,
      liabilitiesAtStart: { qualifiedNonrecourseFinancing: 96_418 },
      liabilitiesAtEnd: { qualifiedNonrecourseFinancing: 132_904 },
      capitalAccount: {
        beginning: 141_873,
        contributed: 40_000,
        currentYearNetIncome: -44_201,
        otherIncreaseOrDecrease: -96,
        withdrawalsAndDistributions: 6000,
        ending: 131_576,
      },
      boxes: [
        { box: "2", amount: -46_730 },
        { box: "5", amount: 611 },
        { box: "6a", amount: 1918 },
        { box: "18", code: "C", amount: 96 },
        { box: "19", code: "A", amount: 6000 },
        { box: "20", code: "Z" },
      ],
      section199A: { section199ADividends: 1744 },
    },
    thisYear: {
      capitalPercent: 0.4915,
      liabilitiesAtStart: { qualifiedNonrecourseFinancing: 132_904 },
      liabilitiesAtEnd: { qualifiedNonrecourseFinancing: 129_377 },
      capitalAccount: {
        beginning: 131_576,
        contributed: 25_000,
        currentYearNetIncome: -20_913,
        otherIncreaseOrDecrease: -121,
        withdrawalsAndDistributions: 9000,
        ending: 126_542,
      },
      boxes: [
        { box: "2", amount: -23_918 },
        { box: "5", amount: 742 },
        { box: "6a", amount: 2263 },
        { box: "18", code: "C", amount: 121 },
        { box: "19", code: "A", amount: 9000 },
        { box: "20", code: "Z" },
      ],
      section199A: { section199ADividends: 2058 },
    },
  },
  { late: true, printedAs: { lastYear: "THORNLAKE PARTNERS FUND II, L.P." }, quality: "scan" },
);

/* Wound up in December 2024: the last distribution was the whole capital account. */
const harrowickEquity = source(
  "k-1-1065",
  "harrowick-equity",
  {
    lastYear: {
      finalK1: true,
      publiclyTraded: false,
      partnerType: "limited",
      profitPercent: 0,
      lossPercent: 0,
      capitalPercent: 0,
      contributedBuiltInGainProperty: false,
      capitalAccount: {
        beginning: 8581,
        currentYearNetIncome: 2735,
        withdrawalsAndDistributions: 11_316,
        ending: 0,
      },
      boxes: [
        { box: "5", amount: 94 },
        { box: "9a", amount: 3847 },
        { box: "13", code: "AE", amount: 1206 },
        { box: "19", code: "A", amount: 11_316 },
        { box: "20", code: "A", amount: 94 },
        { box: "20", code: "B", amount: 1206 },
      ],
    },
  },
  { layout: "software" },
);

export const funds = [fundI, fundII, harrowickEquity];

/* Basis at the start is the capital account and the share of liabilities at the end of 2024. */
const fundIAnswers: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 169_515,
  carriedLosses: { passive: 9212 },
  carriedPassiveQualifiedBusinessLoss: 8906,
};

/* Its only debt is qualified nonrecourse financing, which is at risk. 131,576 + 132,904 = 264,480. */
const fundIIAnswers: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  realEstateProfessional: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 264_480,
  capitalContributions: 25_000,
  carriedLosses: { passive: 59_635 },
};

export const fundAnswers: FactDraft[] = [
  ["k1", makeK1HoldingFactKey("thornlake-partners-fund-i-l-p"), fundIAnswers],
  ["k1", makeK1HoldingFactKey("thornlake-partners-fund-ii-lp"), fundIIAnswers],
];

/* What each 2024 K-1 carries to 2025, as the 2024 return shows it. */
export const carriedFrom2024 = {
  "thornlake-i": { owner: "taxpayer", endingBasis: 169_515, suspendedPassiveLoss: 9212 },
  "thornlake-ii": { owner: "taxpayer", endingBasis: 264_480, suspendedPassiveLoss: 59_635 },
  "harrowick-equity": { owner: "taxpayer", finalInPriorYear: true },
} as const;
